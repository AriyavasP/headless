package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"headless/backend/internal/checkoutguard"
	"headless/backend/internal/woo"
)

type guardTestSlowCheckoutCarter struct {
	*guardTestFakeCarter
}

func (c *guardTestSlowCheckoutCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	if method == http.MethodPost && path == "/checkout" {
		time.Sleep(900 * time.Millisecond)
	}
	return c.guardTestFakeCarter.Do(ctx, method, path, token, body)
}

func TestGuardSlowCheckoutSurvivesServerWriteTimeout(t *testing.T) {
	cart := &guardTestSlowCheckoutCarter{
		guardTestFakeCarter: &guardTestFakeCarter{
			cartBody: guardTestCartBody(`[{"id":1,"key":"a","quantity":1,"categories":[],"totals":{"line_total":"1000"}}]`),
			checkoutResp: []woo.CartResponse{
				{Status: http.StatusOK, Body: []byte(`{"order_id":7,"status":"processing","payment_method":"bacs","order_key":"wc_order_7"}`)},
			},
		},
	}

	h := New(nil, "", slog.New(slog.NewTextHandler(io.Discard, nil))).WithCart(cart).WithCheckoutGuard(checkoutguard.NewMemory()).Routes()
	srv := httptest.NewUnstartedServer(h)
	srv.Config.WriteTimeout = 300 * time.Millisecond
	srv.Start()
	t.Cleanup(srv.Close)

	req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/checkout", bytes.NewReader(guardTestValidBacsRequest()))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Cart-Token", "token")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status %d body %s", resp.StatusCode, body)
	}

	var out struct {
		OrderID int `json:"order_id"`
	}
	if err := json.Unmarshal(body, &out); err != nil {
		t.Fatal(err)
	}
	if out.OrderID != 7 {
		t.Fatalf("order_id %d, want 7", out.OrderID)
	}
}
