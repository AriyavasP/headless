package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"headless/backend/internal/omise"
	"headless/backend/internal/wporder"
)

func TestP2cOmiseConfirmPendingCard3dsReturnsAuthorizeURL(t *testing.T) {
	om := omise.NewMock()
	charge := p2cCreateCharge(t, om, 5000, "tokn_test_3ds", "")
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, charge.ID)
	srv := p2cServer(t, nil, om, orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var pending map[string]any
	if err := json.Unmarshal(resp, &pending); err != nil {
		t.Fatal(err)
	}
	if pending["status"] != "pending" {
		t.Fatalf("status %v", pending["status"])
	}
	authorize, ok := pending["authorize_url"].(string)
	if !ok || !strings.HasPrefix(authorize, "https://example.test/authorize/") {
		t.Fatalf("authorize_url %v", pending["authorize_url"])
	}
	if qr, ok := pending["qr_url"]; ok && qr != "" {
		t.Fatalf("qr_url %v", qr)
	}
}

func TestP2cOmiseConfirmPendingPromptPayHasNoAuthorizeURL(t *testing.T) {
	om := omise.NewMock()
	charge := p2cCreateCharge(t, om, 5000, "", "promptpay")
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, charge.ID)
	srv := p2cServer(t, nil, om, orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var pending map[string]any
	if err := json.Unmarshal(resp, &pending); err != nil {
		t.Fatal(err)
	}
	if pending["status"] != "pending" {
		t.Fatalf("status %v", pending["status"])
	}
	qr, ok := pending["qr_url"].(string)
	if !ok || !strings.HasPrefix(qr, "https://example.test/qr/") {
		t.Fatalf("qr_url %v", pending["qr_url"])
	}
	if _, ok := pending["authorize_url"]; ok {
		t.Fatalf("authorize_url present: %v", pending["authorize_url"])
	}
}

func TestP2cOmiseConfirmPendingNoChargeHasNoAuthorizeURL(t *testing.T) {
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, "")
	srv := p2cServer(t, nil, omise.NewMock(), orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var pending map[string]any
	if err := json.Unmarshal(resp, &pending); err != nil {
		t.Fatal(err)
	}
	if pending["status"] != "pending" {
		t.Fatalf("status %v", pending["status"])
	}
	if _, ok := pending["qr_url"]; ok {
		t.Fatalf("qr_url present: %v", pending["qr_url"])
	}
	if _, ok := pending["authorize_url"]; ok {
		t.Fatalf("authorize_url present: %v", pending["authorize_url"])
	}
}
