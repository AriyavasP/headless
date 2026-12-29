package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"headless/backend/internal/woo"
)

type cartRedeemFakeCarter struct {
	mu         sync.Mutex
	calls      []string
	removeKeys []string
	fn         func(method, path, token string, body []byte) (woo.CartResponse, error)
}

func (f *cartRedeemFakeCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	f.mu.Lock()
	f.calls = append(f.calls, method+" "+path)
	if method == http.MethodPost && path == "/cart/remove-item" {
		var m map[string]string
		if json.Unmarshal(body, &m) == nil {
			f.removeKeys = append(f.removeKeys, m["key"])
		}
	}
	fn := f.fn
	f.mu.Unlock()
	if fn == nil {
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	return fn(method, path, token, body)
}

func (f *cartRedeemFakeCarter) callCount(method, path string) int {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	key := method + " " + path
	for _, c := range f.calls {
		if c == key {
			n++
		}
	}
	return n
}

func (f *cartRedeemFakeCarter) totalCalls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.calls)
}

func (f *cartRedeemFakeCarter) removedKeys() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string(nil), f.removeKeys...)
}

type cartRedeemFakeFetcher struct {
	mu     sync.Mutex
	bodies map[string][]byte
	calls  []string
}

func (f *cartRedeemFakeFetcher) Get(ctx context.Context, path string, q url.Values) (woo.Result, error) {
	f.mu.Lock()
	f.calls = append(f.calls, path)
	body, ok := f.bodies[path]
	f.mu.Unlock()
	if !ok {
		return woo.Result{}, fmt.Errorf("unexpected fetcher call %s", path)
	}
	return woo.Result{Body: body}, nil
}

func (f *cartRedeemFakeFetcher) totalCalls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.calls)
}

func newCartRedeemFetcher() *cartRedeemFakeFetcher {
	return &cartRedeemFakeFetcher{bodies: map[string][]byte{
		"/products/categories": []byte(`[{"id":2,"slug":"redeem"}]`),
		"/products":            []byte(`[{"id":104}]`),
		SettingsPath:           []byte(`{"redeemMinAmount":2000}`),
	}}
}

func cartRedeemServer(t *testing.T, cart Carter, fetcher Fetcher) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(New(fetcher, "", log).WithCart(cart).Routes())
	t.Cleanup(srv.Close)
	return srv
}

func TestCartRedeemBelowThresholdRemovesRedeemLine(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	removeCalls := 0
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/remove-item" {
			removeCalls++
			if removeCalls == 1 {
				return woo.CartResponse{
					Status: http.StatusOK,
					Token:  "tok1",
					Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":1,"categories":[],"totals":{"line_total":"100000"}},{"key":"redeem","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`),
				}, nil
			}
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{}`),
			}, nil
		}
		if method == http.MethodGet && path == "/cart" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":1,"categories":[],"totals":{"line_total":"100000"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/remove-item", "req-token", "", []byte(`{"key":"normal"}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok2" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 1 || got.Items[0].Key != "normal" {
		t.Fatalf("redeem line not removed: %s", body)
	}
	if cart.callCount(http.MethodPost, "/cart/remove-item") != 2 {
		t.Fatalf("remove calls %d", cart.callCount(http.MethodPost, "/cart/remove-item"))
	}
	if cart.callCount(http.MethodGet, "/cart") != 1 {
		t.Fatalf("get calls %d", cart.callCount(http.MethodGet, "/cart"))
	}
	keys := cart.removedKeys()
	if len(keys) != 2 || keys[0] != "normal" || keys[1] != "redeem" {
		t.Fatalf("removed keys %v", keys)
	}
}

func TestCartRedeemAboveThresholdKeepsRedeemLine(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/update-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"300000"}},{"key":"redeem","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/update-item", "req-token", "", []byte(`{"key":"normal","quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 2 || got.Items[1].Key != "redeem" {
		t.Fatalf("redeem line should stay: %s", body)
	}
	if cart.callCount(http.MethodPost, "/cart/remove-item") != 0 {
		t.Fatalf("unexpected remove calls")
	}
	if cart.callCount(http.MethodGet, "/cart") != 0 {
		t.Fatalf("unexpected get calls")
	}
}

func TestCartAddItemDoesNotPruneRedeemLine(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/add-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":1,"categories":[],"totals":{"line_total":"100000"}},{"key":"redeem","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/add-item", "req-token", "", []byte(`{"id":1,"quantity":1}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 2 || got.Items[1].Key != "redeem" {
		t.Fatalf("add-item should not prune: %s", body)
	}
	if cart.totalCalls() != 1 {
		t.Fatalf("cart calls %d", cart.totalCalls())
	}
	if fetcher.totalCalls() != 0 {
		t.Fatalf("fetcher calls %d", fetcher.totalCalls())
	}
}

func TestCartWithoutRedeemItemsUntouched(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/update-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"100000"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/update-item", "req-token", "", []byte(`{"key":"normal","quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 1 || got.Items[0].Key != "normal" {
		t.Fatalf("cart changed: %s", body)
	}
	if cart.totalCalls() != 1 {
		t.Fatalf("cart calls %d", cart.totalCalls())
	}
	if cart.callCount(http.MethodPost, "/cart/remove-item") != 0 {
		t.Fatalf("unexpected remove calls")
	}
	if cart.callCount(http.MethodGet, "/cart") != 0 {
		t.Fatalf("unexpected get calls")
	}
}

func TestCartRedeemListedEligibleStaysBelowThreshold(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/update-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":1,"categories":[],"totals":{"line_total":"100000"}},{"key":"redeem","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2},"extensions":{"rea":{"redeem":[{"id":104,"eligible":true}]}}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/update-item", "req-token", "", []byte(`{"key":"normal","quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 2 || got.Items[1].Key != "redeem" {
		t.Fatalf("listed eligible redeem line should stay: %s", body)
	}
	if cart.callCount(http.MethodPost, "/cart/remove-item") != 0 {
		t.Fatalf("unexpected remove calls")
	}
	if cart.callCount(http.MethodGet, "/cart") != 0 {
		t.Fatalf("unexpected get calls")
	}
}

func TestCartRedeemListedIneligibleRemovedAboveThreshold(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/update-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok1",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"300000"}},{"key":"redeem-bad","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}},{"key":"redeem-good","id":105,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2},"extensions":{"rea":{"redeem":[{"id":104,"eligible":false},{"id":105,"eligible":true}]}}}`),
			}, nil
		}
		if method == http.MethodPost && path == "/cart/remove-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{}`),
			}, nil
		}
		if method == http.MethodGet && path == "/cart" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"300000"}},{"key":"redeem-good","id":105,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/update-item", "req-token", "", []byte(`{"key":"normal","quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok2" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 2 || got.Items[0].Key != "normal" || got.Items[1].Key != "redeem-good" {
		t.Fatalf("only eligible redeem line should stay: %s", body)
	}
	keys := cart.removedKeys()
	if len(keys) != 1 || keys[0] != "redeem-bad" {
		t.Fatalf("removed keys %v", keys)
	}
	if cart.callCount(http.MethodPost, "/cart/remove-item") != 1 {
		t.Fatalf("remove calls %d", cart.callCount(http.MethodPost, "/cart/remove-item"))
	}
	if cart.callCount(http.MethodGet, "/cart") != 1 {
		t.Fatalf("get calls %d", cart.callCount(http.MethodGet, "/cart"))
	}
}

func TestCartRedeemExtensionsArrayFallsBackToThreshold(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/update-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok1",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"100000"}},{"key":"redeem","id":104,"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2},"extensions":[]}`),
			}, nil
		}
		if method == http.MethodPost && path == "/cart/remove-item" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{}`),
			}, nil
		}
		if method == http.MethodGet && path == "/cart" {
			return woo.CartResponse{
				Status: http.StatusOK,
				Token:  "tok2",
				Body:   []byte(`{"items":[{"key":"normal","id":1,"quantity":2,"categories":[],"totals":{"line_total":"100000"}}],"totals":{"currency_minor_unit":2}}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/update-item", "req-token", "", []byte(`{"key":"normal","quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cart-Token") != "tok2" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var got checkoutCart
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 1 || got.Items[0].Key != "normal" {
		t.Fatalf("extensions array should use old threshold rule: %s", body)
	}
	keys := cart.removedKeys()
	if len(keys) != 1 || keys[0] != "redeem" {
		t.Fatalf("removed keys %v", keys)
	}
}

func TestCartAddItemRedeemNotEligibleErrorPassedThrough(t *testing.T) {
	cart := &cartRedeemFakeCarter{}
	cart.fn = func(method, path, token string, body []byte) (woo.CartResponse, error) {
		if method == http.MethodPost && path == "/cart/add-item" {
			return woo.CartResponse{
				Status: http.StatusBadRequest,
				Body:   []byte(`{"code":"rea_redeem_not_eligible","message":"not eligible"}`),
			}, nil
		}
		return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s %s", method, path)
	}
	fetcher := newCartRedeemFetcher()
	srv := cartRedeemServer(t, cart, fetcher)
	code, body, _ := cartDo(t, srv, http.MethodPost, "/api/cart/add-item", "req-token", "", []byte(`{"id":104,"quantity":1}`))
	if code != http.StatusBadRequest {
		t.Fatalf("status %d: %s", code, body)
	}
	if !strings.Contains(string(body), "rea_redeem_not_eligible") {
		t.Fatalf("missing error code: %s", body)
	}
}
