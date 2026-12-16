package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"headless/backend/internal/checkoutguard"
	"headless/backend/internal/omise"
	"headless/backend/internal/woo"
	"headless/backend/internal/wporder"
)

type guardTestFakeCarter struct {
	mu           sync.Mutex
	cartBody     []byte
	checkoutResp []woo.CartResponse // responses for POST /checkout; cycle through
	checkoutIdx  int
	errs         map[string]error
	blockCh      chan struct{} // when set, POST /checkout blocks on this channel before returning
	entered      chan struct{} // signal when POST /checkout is entered
	postCount    int
	emptyAfter   bool
}

func (f *guardTestFakeCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	f.mu.Lock()
	if f.errs != nil {
		if err := f.errs[method+" "+path]; err != nil {
			f.mu.Unlock()
			return woo.CartResponse{}, err
		}
	}
	if method == http.MethodPost && path == "/checkout" {
		if f.entered != nil {
			select {
			case f.entered <- struct{}{}:
			default:
			}
		}
		if f.blockCh != nil {
			f.mu.Unlock()
			select {
			case <-f.blockCh:
			case <-ctx.Done():
				return woo.CartResponse{}, ctx.Err()
			}
			f.mu.Lock()
		}
		f.postCount++
		idx := f.checkoutIdx
		if idx < len(f.checkoutResp) {
			f.checkoutIdx++
		} else {
			f.mu.Unlock()
			return woo.CartResponse{}, errors.New("checkout responses exhausted")
		}
		resp := f.checkoutResp[idx]
		if f.emptyAfter {
			f.cartBody = []byte(`{"items":[],"totals":{"currency_minor_unit":2}}`)
		}
		f.mu.Unlock()
		return resp, nil
	}
	if method == http.MethodGet && path == "/cart" {
		resp := woo.CartResponse{Status: http.StatusOK, Body: f.cartBody}
		f.mu.Unlock()
		return resp, nil
	}
	f.mu.Unlock()
	return woo.CartResponse{}, fmt.Errorf("unexpected call %s %s", method, path)
}

func guardTestNewServer(t *testing.T, cart Carter, guard checkoutguard.Guard, omiseDeps ...*OmiseDeps) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(nil, "", log).WithCart(cart).WithCheckoutGuard(guard)
	if len(omiseDeps) > 0 && omiseDeps[0] != nil {
		s.WithOmise(*omiseDeps[0])
	}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/checkout", s.guardedCheckout)
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv
}

func guardTestDo(t *testing.T, srv *httptest.Server, token string, body []byte, cancel context.CancelFunc) (int, []byte, http.Header) {
	t.Helper()
	req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/checkout", bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Cart-Token", token)
	}
	if cancel != nil {
		ctx, c := context.WithCancel(req.Context())
		req = req.WithContext(ctx)
		cancel = c
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		if cancel != nil {
			return 0, nil, nil
		}
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, b, resp.Header.Clone()
}

func guardTestMakeJWT(userID string) string {
	payload := base64.RawURLEncoding.EncodeToString([]byte(`{"user_id":"` + userID + `"}`))
	return "header." + payload + ".signature"
}

func guardTestValidBacsRequest() []byte {
	return []byte(`{"email":"a@b.com","phone":"0812345678","first_name":"A","last_name":"B","address_1":"1","city":"Bangkok","state":"TH-10","postcode":"10110","payment_method":"bacs","customer_note":""}`)
}

func guardTestCartBody(items string) []byte {
	if items == "" {
		items = `[]`
	}
	return []byte(`{"items":` + items + `,"totals":{"currency_minor_unit":2}}`)
}

func guardTestCheckoutJSON(t *testing.T, mutate func(map[string]any)) []byte {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(guardTestValidBacsRequest(), &m); err != nil {
		t.Fatal(err)
	}
	mutate(m)
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

type guardTestOmiseClient struct {
	*omise.Mock
	mu       sync.Mutex
	pending  bool // report new charges as not yet captured
	requests []omise.ChargeRequest
}

func (c *guardTestOmiseClient) CreateCharge(ctx context.Context, req omise.ChargeRequest) (omise.Charge, error) {
	c.mu.Lock()
	c.requests = append(c.requests, req)
	c.mu.Unlock()
	charge, err := c.Mock.CreateCharge(ctx, req)
	if err == nil && c.pending {
		charge.Status, charge.Paid = "pending", false
	}
	return charge, err
}

func (c *guardTestOmiseClient) RequestsLen() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.requests)
}

func TestGuardConcurrentSameToken(t *testing.T) {
	entered := make(chan struct{}, 2)
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":1,"status":"processing","payment_method":"bacs","order_key":"wc_order_1"}`)},
		},
		emptyAfter: true,
		blockCh:    make(chan struct{}),
		entered:    entered,
	}
	guard := checkoutguard.NewMemory()
	srv := guardTestNewServer(t, cart, guard)

	var wg sync.WaitGroup
	results := make(chan struct {
		status int
		body   []byte
	}, 2)

	// Start first request, wait for it to enter POST /checkout.
	wg.Add(1)
	go func() {
		defer wg.Done()
		status, body, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
		results <- struct {
			status int
			body   []byte
		}{status, body}
	}()
	<-entered

	// Start second request only after first has entered.
	wg.Add(1)
	go func() {
		defer wg.Done()
		status, body, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
		results <- struct {
			status int
			body   []byte
		}{status, body}
	}()
	// The second request must be waiting on the guard, so it never enters POST /checkout.
	time.Sleep(300 * time.Millisecond)
	close(cart.blockCh)
	wg.Wait()
	close(results)

	for res := range results {
		if res.status != http.StatusOK {
			t.Fatalf("status %d", res.status)
		}
		var out map[string]any
		if err := json.Unmarshal(res.body, &out); err != nil {
			t.Fatal(err)
		}
		if out["order_id"].(float64) != 1 {
			t.Fatalf("order_id %v", out["order_id"])
		}
	}
	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 1 {
		t.Fatalf("POST count %d, want 1", cart.postCount)
	}
}

func TestGuardCancelledDuringPostStillCompletes(t *testing.T) {
	entered := make(chan struct{}, 1)
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":40,"status":"processing","payment_method":"bacs","order_key":"wc_order_40"}`)},
		},
		emptyAfter: true,
		blockCh:    make(chan struct{}),
		entered:    entered,
	}
	guard := checkoutguard.NewMemory()
	srv := guardTestNewServer(t, cart, guard)

	// Create request with cancelable context.
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/checkout", bytes.NewReader(guardTestValidBacsRequest()))
	req.Header.Set("Cart-Token", "token")
	ctx, cancel := context.WithCancel(req.Context())
	req = req.WithContext(ctx)

	done := make(chan struct{})
	go func() {
		resp, err := http.DefaultClient.Do(req)
		if resp != nil {
			resp.Body.Close()
		}
		_ = err
		close(done)
	}()

	// Wait until POST /checkout is entered.
	<-entered

	// Cancel the request while POST is blocked.
	cancel()

	// Release block so POST completes.
	close(cart.blockCh)

	// Wait for the first request goroutine to finish.
	<-done

	// Poll for the follow-up to get replay of completed order.
	deadline := time.Now().Add(2 * time.Second)
	var status int
	var body []byte
	for time.Now().Before(deadline) {
		status, body, _ = guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
		if status == http.StatusOK {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	if status != http.StatusOK {
		t.Fatalf("follow-up status %d", status)
	}
	var out map[string]any
	json.Unmarshal(body, &out)
	if out["order_id"].(float64) != 40 {
		t.Fatalf("order_id %v", out["order_id"])
	}

	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 1 {
		t.Fatalf("POST count %d, want 1", cart.postCount)
	}
}

func TestGuardUpstreamFailureThenRetry(t *testing.T) {
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusBadRequest, Body: []byte(`{"code":"some_error"}`)},
			{Status: http.StatusOK, Body: []byte(`{"order_id":3,"status":"processing","payment_method":"bacs","order_key":"wc_order_3"}`)},
		},
		emptyAfter: false,
	}
	guard := checkoutguard.NewMemory()
	srv := guardTestNewServer(t, cart, guard)

	status, _, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
	if status == http.StatusOK {
		t.Fatalf("first status %d", status)
	}
	status, body, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
	if status != http.StatusOK {
		t.Fatalf("second status %d", status)
	}
	var out map[string]any
	json.Unmarshal(body, &out)
	if out["order_id"].(float64) != 3 {
		t.Fatalf("order_id %v", out["order_id"])
	}
	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 2 {
		t.Fatalf("POST count %d, want 2", cart.postCount)
	}
}

func TestGuardDifferentUserIDsNoShare(t *testing.T) {
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":10,"status":"processing","payment_method":"bacs","order_key":"wc_order_10"}`)},
			{Status: http.StatusOK, Body: []byte(`{"order_id":20,"status":"processing","payment_method":"bacs","order_key":"wc_order_20"}`)},
		},
		emptyAfter: false,
	}
	guard := checkoutguard.NewMemory()
	srv := guardTestNewServer(t, cart, guard)

	token1 := guardTestMakeJWT("user1")
	token2 := guardTestMakeJWT("user2")

	status, body, _ := guardTestDo(t, srv, token1, guardTestValidBacsRequest(), nil)
	if status != http.StatusOK {
		t.Fatalf("token1 status %d", status)
	}
	var out1 map[string]any
	json.Unmarshal(body, &out1)
	if out1["order_id"].(float64) != 10 {
		t.Fatalf("token1 order %v", out1["order_id"])
	}

	status, body, _ = guardTestDo(t, srv, token2, guardTestValidBacsRequest(), nil)
	if status != http.StatusOK {
		t.Fatalf("token2 status %d", status)
	}
	var out2 map[string]any
	json.Unmarshal(body, &out2)
	if out2["order_id"].(float64) != 20 {
		t.Fatalf("token2 order %v", out2["order_id"])
	}

	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 2 {
		t.Fatalf("POST count %d, want 2", cart.postCount)
	}
}

func TestGuardCartRefilledNewOrder(t *testing.T) {
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":30,"status":"processing","payment_method":"bacs","order_key":"wc_order_30"}`)},
			{Status: http.StatusOK, Body: []byte(`{"order_id":31,"status":"processing","payment_method":"bacs","order_key":"wc_order_31"}`)},
		},
		emptyAfter: true,
	}
	guard := checkoutguard.NewMemory()
	srv := guardTestNewServer(t, cart, guard)

	status, body, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
	if status != http.StatusOK {
		t.Fatalf("first status %d", status)
	}
	var out1 map[string]any
	json.Unmarshal(body, &out1)
	if out1["order_id"].(float64) != 30 {
		t.Fatalf("first order %v", out1["order_id"])
	}
	cart.mu.Lock()
	cart.cartBody = guardTestCartBody(`[{"id":2,"key":"b","quantity":1,"categories":[],"totals":{"line_total":"2000"}}]`)
	cart.emptyAfter = false
	cart.mu.Unlock()

	status, body, _ = guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
	if status != http.StatusOK {
		t.Fatalf("second status %d", status)
	}
	var out2 map[string]any
	json.Unmarshal(body, &out2)
	if out2["order_id"].(float64) != 31 {
		t.Fatalf("second order %v", out2["order_id"])
	}

	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 2 {
		t.Fatalf("POST count %d, want 2", cart.postCount)
	}
}

type guardTestFailingGuard struct{}

func (guardTestFailingGuard) Acquire(ctx context.Context, session string) (checkoutguard.Lease, error) {
	return nil, errors.New("guard internal failure")
}

func TestGuardAcquireErrorNoUpstream(t *testing.T) {
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":1}`)},
		},
	}
	guard := guardTestFailingGuard{}
	srv := guardTestNewServer(t, cart, guard)

	status, body, _ := guardTestDo(t, srv, "token", guardTestValidBacsRequest(), nil)
	if status != http.StatusBadGateway {
		t.Fatalf("status %d body %s", status, body)
	}
	cart.mu.Lock()
	defer cart.mu.Unlock()
	if cart.postCount != 0 {
		t.Fatalf("POST count %d, want 0", cart.postCount)
	}
}

// Omise guard tests.

func TestGuardOmiseConcurrentSameCartDifferentTokens(t *testing.T) {
	for _, tc := range []struct {
		name          string
		chargeStatus  string
		paid          bool
		expectedOrder string
	}{
		{name: "captured immediately", chargeStatus: "successful", paid: true, expectedOrder: "processing"},
		{name: "stays pending", chargeStatus: "pending", paid: false, expectedOrder: "pending"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			entered := make(chan struct{}, 2)
			cart := &guardTestFakeCarter{
				cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"5000"}}]`),
				checkoutResp: []woo.CartResponse{
					{Status: http.StatusOK, Body: []byte(`{"order_id":42,"order_number":"1042","status":"pending","payment_method":"rea_omise","order_key":"wc_order_abc123","payment_result":{"payment_status":"pending"}}`)},
				},
				blockCh: make(chan struct{}),
				entered: entered,
			}
			omClient := &guardTestOmiseClient{Mock: omise.NewMock(), pending: !tc.paid}
			orders := wporder.NewMock()
			orders.Add(wporder.Order{
				ID:         42,
				Number:     "1042",
				Status:     "pending",
				Currency:   "THB",
				TotalMinor: 5000,
				ChargeID:   "",
			}, "wc_order_abc123")

			guard := checkoutguard.NewMemory()
			deps := &OmiseDeps{Client: omClient, Orders: orders, ReturnBase: "https://shop.example"}
			srv := guardTestNewServer(t, cart, guard, deps)

			var wg sync.WaitGroup
			results := make(chan struct {
				status int
				body   []byte
			}, 2)

			// First request.
			wg.Add(1)
			go func() {
				defer wg.Done()
				status, body, _ := guardTestDo(t, srv, "token", guardTestCheckoutJSON(t, func(m map[string]any) {
					m["payment_method"] = "omise"
					m["omise_token"] = "tokn_test_success1234"
				}), nil)
				results <- struct {
					status int
					body   []byte
				}{status, body}
			}()
			<-entered

			// Second request with different token.
			wg.Add(1)
			go func() {
				defer wg.Done()
				status, body, _ := guardTestDo(t, srv, "token", guardTestCheckoutJSON(t, func(m map[string]any) {
					m["payment_method"] = "omise"
					m["omise_token"] = "tokn_test_success9999"
				}), nil)
				results <- struct {
					status int
					body   []byte
				}{status, body}
			}()
			// The second request must be waiting on the guard, so it never enters POST /checkout.
			time.Sleep(300 * time.Millisecond)
			close(cart.blockCh)
			wg.Wait()
			close(results)

			// Collect results.
			var got []struct {
				status int
				body   []byte
			}
			for r := range results {
				got = append(got, r)
			}
			if len(got) != 2 {
				t.Fatalf("got %d responses", len(got))
			}
			for _, r := range got {
				if r.status != http.StatusOK {
					t.Fatalf("status %d body %s", r.status, r.body)
				}
				var out checkoutOrderResponse
				if err := json.Unmarshal(r.body, &out); err != nil {
					t.Fatal(err)
				}
				if out.OrderID != 42 || out.OrderKey != "wc_order_abc123" {
					t.Fatalf("order identity %d %q", out.OrderID, out.OrderKey)
				}
			}

			// Verify counts.
			cart.mu.Lock()
			postCount := cart.postCount
			cart.mu.Unlock()
			if postCount != 1 {
				t.Fatalf("POST /checkout count %d, want 1", postCount)
			}
			if omClient.RequestsLen() != 1 {
				t.Fatalf("CreateCharge count %d, want 1", omClient.RequestsLen())
			}

			// Verify order status after first request (should be expected).
			order, err := orders.Order(context.Background(), 42, "wc_order_abc123")
			if err != nil {
				t.Fatal(err)
			}
			if order.Status != tc.expectedOrder {
				t.Fatalf("order status %q, want %q", order.Status, tc.expectedOrder)
			}
		})
	}
}

func TestGuardOmiseStoredOrderFailedRetryNewOrder(t *testing.T) {
	cart := &guardTestFakeCarter{
		cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"5000"}}]`),
		checkoutResp: []woo.CartResponse{
			{Status: http.StatusOK, Body: []byte(`{"order_id":42,"order_number":"1042","status":"pending","payment_method":"rea_omise","order_key":"wc_order_abc123","payment_result":{"payment_status":"pending"}}`)},
			{Status: http.StatusOK, Body: []byte(`{"order_id":43,"order_number":"1043","status":"pending","payment_method":"rea_omise","order_key":"wc_order_def456","payment_result":{"payment_status":"pending"}}`)},
		},
	}
	omClient := &guardTestOmiseClient{Mock: omise.NewMock(), pending: true}
	orders := wporder.NewMock()
	orders.Add(wporder.Order{
		ID:         42,
		Number:     "1042",
		Status:     "pending",
		Currency:   "THB",
		TotalMinor: 5000,
		ChargeID:   "",
	}, "wc_order_abc123")
	orders.Add(wporder.Order{
		ID:         43,
		Number:     "1043",
		Status:     "pending",
		Currency:   "THB",
		TotalMinor: 5000,
		ChargeID:   "",
	}, "wc_order_def456")

	guard := checkoutguard.NewMemory()
	deps := &OmiseDeps{Client: omClient, Orders: orders, ReturnBase: "https://shop.example"}
	srv := guardTestNewServer(t, cart, guard, deps)

	// First request: should succeed and create order 42. We will then mark order 42 as failed.
	firstStatus, firstBody, _ := guardTestDo(t, srv, "token", guardTestCheckoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_success1234"
	}), nil)
	if firstStatus != http.StatusOK {
		t.Fatalf("first status %d body %s", firstStatus, firstBody)
	}
	var firstOut checkoutOrderResponse
	if err := json.Unmarshal(firstBody, &firstOut); err != nil {
		t.Fatal(err)
	}
	if firstOut.OrderID != 42 {
		t.Fatalf("first order id %d", firstOut.OrderID)
	}

	// Mark order 42 as failed in mock.
	if _, err := orders.ReportPayment(context.Background(), 42, "wc_order_abc123", wporder.OutcomeFailed, "", 0); err != nil {
		t.Fatal(err)
	}

	// Second request: should not replay because order failed; should create new order.
	secondStatus, secondBody, _ := guardTestDo(t, srv, "token", guardTestCheckoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_success9999"
	}), nil)
	if secondStatus != http.StatusOK {
		t.Fatalf("second status %d body %s", secondStatus, secondBody)
	}
	var secondOut checkoutOrderResponse
	if err := json.Unmarshal(secondBody, &secondOut); err != nil {
		t.Fatal(err)
	}
	if secondOut.OrderID != 43 {
		t.Fatalf("second order id %d", secondOut.OrderID)
	}

	cart.mu.Lock()
	postCount := cart.postCount
	cart.mu.Unlock()
	if postCount != 2 {
		t.Fatalf("POST /checkout count %d, want 2", postCount)
	}
	if omClient.RequestsLen() != 2 {
		t.Fatalf("CreateCharge count %d, want 2", omClient.RequestsLen())
	}
}
