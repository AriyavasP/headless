package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"headless/backend/internal/ratelimit"
	"headless/backend/internal/woo"
)

const (
	cartMaxBody            = 4 << 10
	cartMaxTokenLen        = 2048
	cartMaxKeyLen          = 256
	cartMaxCodeLen         = 128
	cartMaxQuantity        = 9999
	cartMaxAddressFieldLen = 100
	cartMaxPostcodeLen     = 20
	cartMaxRateIDLen       = 128
	cartMaxPackageID       = 100
)

type Carter interface {
	Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error)
}

func (s *Server) WithCart(c Carter) *Server {
	s.cart = c
	s.couponLimiter = ratelimit.New(time.Now, 50000)
	return s
}

func (s *Server) cartRoutes(mux *http.ServeMux) {
	if s.cart == nil {
		return
	}
	mux.HandleFunc("GET /api/cart", s.cartGet)
	mux.HandleFunc("POST /api/cart/add-item", s.cartAddItem)
	mux.HandleFunc("POST /api/cart/update-item", s.cartUpdateItem)
	mux.HandleFunc("POST /api/cart/remove-item", s.cartRemoveItem)
	mux.HandleFunc("POST /api/cart/apply-coupon", s.cartApplyCoupon)
	mux.HandleFunc("POST /api/cart/remove-coupon", s.cartRemoveCoupon)
	mux.HandleFunc("POST /api/cart/update-customer", s.cartUpdateCustomer)
	mux.HandleFunc("POST /api/cart/select-shipping-rate", s.cartSelectShippingRate)
}

var cartAllowedErrors = map[string]bool{
	"rea_redeem_limit":                                true,
	"rea_redeem_not_eligible":                         true,
	"woocommerce_rest_cart_coupon_error":              true,
	"woocommerce_rest_cart_invalid_key":               true,
	"woocommerce_rest_cart_invalid_product":           true,
	"woocommerce_rest_product_invalid_quantity":       true,
	"woocommerce_rest_product_not_purchasable":        true,
	"woocommerce_rest_product_out_of_stock":           true,
	"woocommerce_rest_product_partially_out_of_stock": true,
	"woocommerce_rest_product_too_many_in_cart":       true,
}

func (s *Server) cartGet(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	s.cartForward(w, r, http.MethodGet, "/cart", nil)
}

func (s *Server) cartAddItem(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		ID       int `json:"id"`
		Quantity int `json:"quantity"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.ID <= 0 {
		writeError(w, http.StatusBadRequest, "invalid id")
		return
	}
	if req.Quantity < 1 || req.Quantity > cartMaxQuantity {
		writeError(w, http.StatusBadRequest, "invalid quantity")
		return
	}
	body, _ := json.Marshal(map[string]int{"id": req.ID, "quantity": req.Quantity})
	s.cartForward(w, r, http.MethodPost, "/cart/add-item", body)
}

func (s *Server) cartUpdateItem(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		Key      string `json:"key"`
		Quantity int    `json:"quantity"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.Key == "" || len(req.Key) > cartMaxKeyLen {
		writeError(w, http.StatusBadRequest, "invalid key")
		return
	}
	if req.Quantity < 1 || req.Quantity > cartMaxQuantity {
		writeError(w, http.StatusBadRequest, "invalid quantity")
		return
	}
	body, _ := json.Marshal(map[string]any{"key": req.Key, "quantity": req.Quantity})
	s.cartForward(w, r, http.MethodPost, "/cart/update-item", body)
}

func (s *Server) cartRemoveItem(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		Key string `json:"key"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.Key == "" || len(req.Key) > cartMaxKeyLen {
		writeError(w, http.StatusBadRequest, "invalid key")
		return
	}
	body, _ := json.Marshal(map[string]string{"key": req.Key})
	s.cartForward(w, r, http.MethodPost, "/cart/remove-item", body)
}

func (s *Server) cartApplyCoupon(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		Code string `json:"code"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.Code == "" || len(req.Code) > cartMaxCodeLen {
		writeError(w, http.StatusBadRequest, "invalid code")
		return
	}
	if !s.couponAllowed(w, r) {
		return
	}
	body, _ := json.Marshal(map[string]string{"code": req.Code})
	s.cartForward(w, r, http.MethodPost, "/cart/apply-coupon", body)
}

func (s *Server) cartRemoveCoupon(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		Code string `json:"code"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.Code == "" || len(req.Code) > cartMaxCodeLen {
		writeError(w, http.StatusBadRequest, "invalid code")
		return
	}
	body, _ := json.Marshal(map[string]string{"code": req.Code})
	s.cartForward(w, r, http.MethodPost, "/cart/remove-coupon", body)
}

func (s *Server) cartUpdateCustomer(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	type address struct {
		Country  string `json:"country"`
		State    string `json:"state"`
		Postcode string `json:"postcode"`
		City     string `json:"city"`
	}
	var req struct {
		ShippingAddress address `json:"shipping_address"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	a := req.ShippingAddress
	if len(a.Country) != 2 ||
		a.Country[0] < 'A' || a.Country[0] > 'Z' ||
		a.Country[1] < 'A' || a.Country[1] > 'Z' {
		writeError(w, http.StatusBadRequest, "invalid address")
		return
	}
	if len(a.State) > cartMaxAddressFieldLen || len(a.City) > cartMaxAddressFieldLen {
		writeError(w, http.StatusBadRequest, "invalid address")
		return
	}
	if !cartValidPostcode(a.Postcode) {
		writeError(w, http.StatusBadRequest, "invalid address")
		return
	}
	body, _ := json.Marshal(struct {
		ShippingAddress address `json:"shipping_address"`
		BillingAddress  address `json:"billing_address"`
	}{ShippingAddress: a, BillingAddress: a})
	s.cartForward(w, r, http.MethodPost, "/cart/update-customer", body)
}

func (s *Server) cartSelectShippingRate(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !cartTokenOK(w, r) {
		return
	}
	var req struct {
		PackageID *int   `json:"package_id"`
		RateID    string `json:"rate_id"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.PackageID == nil || *req.PackageID < 0 || *req.PackageID > cartMaxPackageID || !cartValidRateID(req.RateID) {
		writeError(w, http.StatusBadRequest, "invalid rate")
		return
	}
	body, _ := json.Marshal(struct {
		PackageID int    `json:"package_id"`
		RateID    string `json:"rate_id"`
	}{PackageID: *req.PackageID, RateID: req.RateID})
	s.cartForward(w, r, http.MethodPost, "/cart/select-shipping-rate", body)
}

func cartValidPostcode(postcode string) bool {
	if len(postcode) > cartMaxPostcodeLen {
		return false
	}
	for i := 0; i < len(postcode); i++ {
		b := postcode[i]
		switch {
		case b >= 'A' && b <= 'Z':
		case b >= 'a' && b <= 'z':
		case b >= '0' && b <= '9':
		case b == ' ', b == '-':
		default:
			return false
		}
	}
	return true
}

func cartValidRateID(rateID string) bool {
	if rateID == "" || len(rateID) > cartMaxRateIDLen {
		return false
	}
	for i := 0; i < len(rateID); i++ {
		b := rateID[i]
		switch {
		case b >= 'A' && b <= 'Z':
		case b >= 'a' && b <= 'z':
		case b >= '0' && b <= '9':
		case b == '_', b == ':', b == '.', b == '-':
		default:
			return false
		}
	}
	return true
}

func cartTokenOK(w http.ResponseWriter, r *http.Request) bool {
	if !cartValidToken(r.Header.Get("Cart-Token")) {
		writeError(w, http.StatusBadRequest, "invalid cart token")
		return false
	}
	return true
}

func cartValidToken(token string) bool {
	if token == "" {
		return true
	}
	if len(token) > cartMaxTokenLen {
		return false
	}
	for i := 0; i < len(token); i++ {
		b := token[i]
		switch {
		case b >= 'A' && b <= 'Z':
		case b >= 'a' && b <= 'z':
		case b >= '0' && b <= '9':
		case b == '-', b == '_', b == '.':
		default:
			return false
		}
	}
	return true
}

func cartDecodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, cartMaxBody)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return false
	}
	var extra json.RawMessage
	if err := dec.Decode(&extra); err != io.EOF {
		writeError(w, http.StatusBadRequest, "invalid request")
		return false
	}
	return true
}

func (s *Server) cartForward(w http.ResponseWriter, r *http.Request, method, path string, body []byte) {
	w.Header().Set("Cache-Control", "no-store")
	if s.cart == nil {
		s.upstreamError(w, errors.New("cart client not configured"))
		return
	}
	token := r.Header.Get("Cart-Token")
	// Carry the member identity on every upstream cart call, including redeem pruning.
	r = r.WithContext(s.checkoutCustomerContext(r))
	res, err := s.cart.Do(r.Context(), method, path, token, body)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	if res.Status >= 200 && res.Status < 300 {
		if method != http.MethodGet && path != "/cart/add-item" {
			var cart checkoutCart
			if json.Unmarshal(res.Body, &cart) == nil && len(cart.Items) > 0 {
				keys, violated, err := s.redeemViolation(r.Context(), cart)
				if err == nil && violated {
					tokenToUse := token
					if res.Token != "" {
						tokenToUse = res.Token
					}
					pruned := true
					for _, key := range keys {
						removeBody, err := json.Marshal(map[string]string{"key": key})
						if err != nil {
							pruned = false
							break
						}
						removeRes, err := s.cart.Do(r.Context(), http.MethodPost, "/cart/remove-item", tokenToUse, removeBody)
						if err != nil {
							pruned = false
							break
						}
						if removeRes.Token != "" {
							tokenToUse = removeRes.Token
						}
					}
					if pruned {
						cartRes, err := s.cart.Do(r.Context(), http.MethodGet, "/cart", tokenToUse, nil)
						if err == nil && cartRes.Status >= 200 && cartRes.Status < 300 {
							res = cartRes
						}
					}
				}
			}
		}
		if res.Token != "" {
			w.Header().Set("Cart-Token", res.Token)
		}
		writeJSON(w, http.StatusOK, res.Body)
		return
	}
	// WooCommerce answers 401 (missing nonce) to a Cart-Token it cannot read: expired, signed by another site or
	// issued by the mock. Say so, so the storefront drops the stale cookie and starts a new cart.
	if token != "" && res.Status == http.StatusUnauthorized {
		writeError(w, http.StatusBadRequest, "invalid cart token")
		return
	}
	if res.Status >= 400 && res.Status < 500 {
		var e struct {
			Code string `json:"code"`
		}
		if json.Unmarshal(res.Body, &e) == nil && cartAllowedErrors[e.Code] {
			if res.Token != "" {
				w.Header().Set("Cart-Token", res.Token)
			}
			writeError(w, res.Status, e.Code)
			return
		}
	}
	s.upstreamError(w, errors.New("cart upstream failure"))
}
