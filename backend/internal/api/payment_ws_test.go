package api

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"headless/backend/internal/omise"
	"headless/backend/internal/wporder"
)

func wsTestServer(t *testing.T, apiKey string) (*httptest.Server, *Server, *wporder.Mock, *omise.Mock) {
	t.Helper()
	orders := wporder.NewMock()
	omiseMock := omise.NewMock()
	deps := OmiseDeps{
		Client:     omiseMock,
		Orders:     orders,
		ReturnBase: "http://allowed.example",
		Log:        slog.Default(),
	}
	s := New(nil, apiKey, slog.Default()).WithOmise(deps)
	s.WithPaymentSocket(NewMemoryPaymentNotifier(), []string{"http://allowed.example"})
	ts := httptest.NewServer(s.Routes())
	t.Cleanup(ts.Close)
	return ts, s, orders, omiseMock
}

func wsTestTicket(t *testing.T, ts *httptest.Server, orderID int, key, apiKey string, wantStatus int) string {
	t.Helper()
	body, _ := json.Marshal(map[string]any{"order": orderID, "key": key})
	req, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/omise/ws-ticket", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+apiKey)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("ticket request: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != wantStatus {
		t.Fatalf("ticket status = %d, want %d", resp.StatusCode, wantStatus)
	}
	if wantStatus != http.StatusOK {
		return ""
	}
	var out struct {
		Ticket string `json:"ticket"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode ticket: %v", err)
	}
	if out.Ticket == "" {
		t.Fatal("empty ticket")
	}
	return out.Ticket
}

func wsTestDial(t *testing.T, url, origin string) (*websocket.Conn, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	opts := &websocket.DialOptions{}
	if origin != "" {
		opts.HTTPHeader = http.Header{"Origin": []string{origin}}
	}
	conn, _, err := websocket.Dial(ctx, url, opts)
	if err != nil {
		return nil, err
	}
	return conn, nil
}

func wsTestRead(t *testing.T, conn *websocket.Conn) ([]byte, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, data, err := conn.Read(ctx)
	return data, err
}

func wsTestSendAuth(t *testing.T, conn *websocket.Conn, ticket string) {
	t.Helper()
	msg := map[string]any{"type": "auth", "data": map[string]string{"ticket": ticket}}
	if err := writeWSJSON(context.Background(), conn, msg); err != nil {
		t.Fatalf("send auth: %v", err)
	}
}

func wsTestExpectReady(t *testing.T, conn *websocket.Conn) {
	t.Helper()
	data, err := wsTestRead(t, conn)
	if err != nil {
		t.Fatalf("read ready: %v", err)
	}
	var msg map[string]any
	if err := json.Unmarshal(data, &msg); err != nil {
		t.Fatalf("unmarshal ready: %v", err)
	}
	if msg["type"] != "ready" {
		t.Fatalf("expected ready, got %v", msg)
	}
}

func wsTestExpectPaymentStatus(t *testing.T, conn *websocket.Conn, wantStatus string) {
	t.Helper()
	data, err := wsTestRead(t, conn)
	if err != nil {
		t.Fatalf("read payment status: %v", err)
	}
	var msg struct {
		Type string `json:"type"`
		Data struct {
			Status string `json:"status"`
		} `json:"data"`
	}
	if err := json.Unmarshal(data, &msg); err != nil {
		t.Fatalf("unmarshal payment status: %v", err)
	}
	if msg.Type != "payment.status" || msg.Data.Status != wantStatus {
		t.Fatalf("unexpected message: %s", data)
	}
}

func TestPaymentWSTicketEndpoint(t *testing.T) {
	ts, _, orders, _ := wsTestServer(t, "k")
	orderID := 101
	key := "wc_order_abc123"
	orders.Add(wporder.Order{ID: orderID, Number: "101", Status: "pending", TotalMinor: 100}, key)

	// Without API key -> 401
	wsTestTicket(t, ts, orderID, key, "", http.StatusUnauthorized)

	// Wrong order key -> 404
	wsTestTicket(t, ts, orderID, "wc_order_wrong123", "k", http.StatusNotFound)

	// Valid -> 200 with ticket
	wsTestTicket(t, ts, orderID, key, "k", http.StatusOK)
}

func TestPaymentWSFlowPaid(t *testing.T) {
	ts, s, orders, _ := wsTestServer(t, "k")
	orderID := 102
	key := "wc_order_abc123"
	// Set status processing so reconcileOrderDetail returns paid without charge.
	orders.Add(wporder.Order{ID: orderID, Number: "102", Status: "processing", TotalMinor: 100}, key)

	ticket := wsTestTicket(t, ts, orderID, key, "k", http.StatusOK)
	url := strings.Replace(ts.URL, "http", "ws", 1) + "/ws/payment"
	conn, err := wsTestDial(t, url, "http://allowed.example")
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.Close(websocket.StatusNormalClosure, "")

	wsTestSendAuth(t, conn, ticket)
	wsTestExpectReady(t, conn)

	// Trigger paid through reconcileOrderDetail.
	_, err = s.reconcileOrderDetail(context.Background(), orderID, key, "")
	if err != nil {
		t.Fatalf("reconcile: %v", err)
	}
	wsTestExpectPaymentStatus(t, conn, "paid")
}

func TestPaymentWSEventOnlyForOrder(t *testing.T) {
	ts, s, orders, _ := wsTestServer(t, "k")
	orderID1 := 103
	orderID2 := 104
	key1 := "wc_order_abc123"
	key2 := "wc_order_def456"
	orders.Add(wporder.Order{ID: orderID1, Number: "103", Status: "processing", TotalMinor: 100}, key1)
	orders.Add(wporder.Order{ID: orderID2, Number: "104", Status: "processing", TotalMinor: 100}, key2)

	ticket := wsTestTicket(t, ts, orderID1, key1, "k", http.StatusOK)
	url := strings.Replace(ts.URL, "http", "ws", 1) + "/ws/payment"
	conn, err := wsTestDial(t, url, "http://allowed.example")
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.Close(websocket.StatusNormalClosure, "")

	wsTestSendAuth(t, conn, ticket)
	wsTestExpectReady(t, conn)

	// Publish event for other order; should not be received.
	s.reconcileOrderDetail(context.Background(), orderID2, key2, "")
	time.Sleep(100 * time.Millisecond)

	// Now publish for our order; should receive.
	s.reconcileOrderDetail(context.Background(), orderID1, key1, "")
	wsTestExpectPaymentStatus(t, conn, "paid")
}

func TestPaymentWSTicketSingleUseAndGarbage(t *testing.T) {
	ts, _, orders, _ := wsTestServer(t, "k")
	orderID := 105
	key := "wc_order_abc123"
	orders.Add(wporder.Order{ID: orderID, Number: "105", Status: "processing", TotalMinor: 100}, key)

	ticket := wsTestTicket(t, ts, orderID, key, "k", http.StatusOK)
	url := strings.Replace(ts.URL, "http", "ws", 1) + "/ws/payment"

	// First connection uses ticket successfully.
	conn1, err := wsTestDial(t, url, "http://allowed.example")
	if err != nil {
		t.Fatalf("dial first: %v", err)
	}
	wsTestSendAuth(t, conn1, ticket)
	wsTestExpectReady(t, conn1)
	conn1.Close(websocket.StatusNormalClosure, "")

	// Second connection with same ticket should be rejected.
	conn2, err := wsTestDial(t, url, "http://allowed.example")
	if err != nil {
		t.Fatalf("dial second: %v", err)
	}
	defer conn2.Close(websocket.StatusNormalClosure, "")
	wsTestSendAuth(t, conn2, ticket)
	_, err = wsTestRead(t, conn2)
	if err == nil {
		t.Fatal("expected error for reused ticket")
	}
	if wsStatus := websocket.CloseStatus(err); wsStatus != websocket.StatusPolicyViolation {
		t.Fatalf("close status = %v, want policy violation", wsStatus)
	}

	// Garbage ticket also policy violation.
	conn3, err := wsTestDial(t, url, "http://allowed.example")
	if err != nil {
		t.Fatalf("dial garbage: %v", err)
	}
	defer conn3.Close(websocket.StatusNormalClosure, "")
	wsTestSendAuth(t, conn3, "garbage")
	_, err = wsTestRead(t, conn3)
	if err == nil {
		t.Fatal("expected error for garbage ticket")
	}
	if wsStatus := websocket.CloseStatus(err); wsStatus != websocket.StatusPolicyViolation {
		t.Fatalf("close status = %v, want policy violation", wsStatus)
	}
}

func TestPaymentWSOriginRejected(t *testing.T) {
	ts, _, orders, _ := wsTestServer(t, "k")
	orderID := 106
	key := "wc_order_abc123"
	orders.Add(wporder.Order{ID: orderID, Number: "106", Status: "processing", TotalMinor: 100}, key)

	url := strings.Replace(ts.URL, "http", "ws", 1) + "/ws/payment"

	// Disallowed origin should be refused by websocket.Accept.
	conn, err := wsTestDial(t, url, "http://evil.example")
	if err == nil {
		conn.Close(websocket.StatusNormalClosure, "")
		t.Fatal("expected dial error for disallowed origin")
	}
}

func TestMemoryNotifierCancelAndNonBlockingPublish(t *testing.T) {
	n := NewMemoryPaymentNotifier()

	// Subscribe and cancel.
	events, cancel := n.Subscribe(123)
	cancel()
	cancel() // idempotent
	if left := len(n.(*memoryNotifier).subs); left != 0 {
		t.Fatalf("%d subscriptions left after cancel", left)
	}
	n.Publish(123, "paid")
	select {
	case status := <-events:
		t.Fatalf("received %q after cancel", status)
	default:
	}

	// Publish with no readers must not block.
	done := make(chan struct{})
	go func() {
		n.Publish(123, "paid")
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Publish blocked")
	}
}
