package mock_test

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"

	"headless/backend/internal/config"
	"headless/backend/internal/mock"
)

func TestCheckout(t *testing.T) {
	client := mock.NewCartClient(config.Config{})
	ctx := context.Background()

	addResp, err := client.Do(ctx, http.MethodPost, "/cart/add-item", "", []byte(`{"id":101,"quantity":1}`))
	if err != nil {
		t.Fatal(err)
	}
	if addResp.Status != http.StatusCreated {
		t.Fatalf("add item: status %d body %s", addResp.Status, addResp.Body)
	}
	token := addResp.Token
	if token == "" {
		t.Fatal("missing cart token")
	}

	checkoutResp, err := client.Do(ctx, http.MethodPost, "/checkout", token, []byte(`{"payment_method":"bacs","billing_address":{}}`))
	if err != nil {
		t.Fatal(err)
	}
	if checkoutResp.Status != http.StatusOK {
		t.Fatalf("checkout: status %d body %s", checkoutResp.Status, checkoutResp.Body)
	}
	var order struct {
		OrderID       int    `json:"order_id"`
		Status        string `json:"status"`
		PaymentMethod string `json:"payment_method"`
	}
	if err := json.Unmarshal(checkoutResp.Body, &order); err != nil {
		t.Fatal(err)
	}
	if order.OrderID < 1000 {
		t.Fatalf("order_id %d, want >= 1000", order.OrderID)
	}
	if order.Status != "on-hold" {
		t.Errorf("status %q, want on-hold", order.Status)
	}
	if order.PaymentMethod != "bacs" {
		t.Errorf("payment_method %q, want bacs", order.PaymentMethod)
	}
	token = checkoutResp.Token

	cartResp, err := client.Do(ctx, http.MethodGet, "/cart", token, nil)
	if err != nil {
		t.Fatal(err)
	}
	if cartResp.Status != http.StatusOK {
		t.Fatalf("cart: status %d body %s", cartResp.Status, cartResp.Body)
	}
	var cart struct {
		Items      []json.RawMessage `json:"items"`
		ItemsCount int               `json:"items_count"`
	}
	if err := json.Unmarshal(cartResp.Body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 0 || cart.ItemsCount != 0 {
		t.Fatalf("cart not empty: items=%d count=%d body=%s", len(cart.Items), cart.ItemsCount, cartResp.Body)
	}

	emptyResp, err := client.Do(ctx, http.MethodPost, "/checkout", token, []byte(`{"payment_method":"bacs","billing_address":{}}`))
	if err != nil {
		t.Fatal(err)
	}
	if emptyResp.Status != http.StatusBadRequest {
		t.Fatalf("empty checkout: status %d body %s", emptyResp.Status, emptyResp.Body)
	}
	var emptyErr struct {
		Code string `json:"code"`
	}
	if err := json.Unmarshal(emptyResp.Body, &emptyErr); err != nil {
		t.Fatal(err)
	}
	if emptyErr.Code != "woocommerce_rest_cart_empty" {
		t.Errorf("empty checkout code %q, want woocommerce_rest_cart_empty", emptyErr.Code)
	}
}
