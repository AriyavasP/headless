package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"unicode/utf8"

	"headless/backend/internal/checkoutguard"
)

const checkoutMaxBody = 8 << 10

type checkoutBillingRequest struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Phone     string `json:"phone"`
	Address1  string `json:"address_1"`
	Address2  string `json:"address_2"`
	City      string `json:"city"`
	State     string `json:"state"`
	Postcode  string `json:"postcode"`
}

type checkoutRequest struct {
	Email          string                  `json:"email"`
	Phone          string                  `json:"phone"`
	FirstName      string                  `json:"first_name"`
	LastName       string                  `json:"last_name"`
	Address1       string                  `json:"address_1"`
	Address2       string                  `json:"address_2"`
	City           string                  `json:"city"`
	State          string                  `json:"state"`
	Postcode       string                  `json:"postcode"`
	PaymentMethod  string                  `json:"payment_method"`
	OmiseToken     string                  `json:"omise_token"`
	Bank           string                  `json:"bank"`
	CustomerNote   string                  `json:"customer_note"`
	MarketingOptIn bool                    `json:"marketing_opt_in"`
	TruemoneyPhone string                  `json:"truemoney_phone"`
	Billing        *checkoutBillingRequest `json:"billing,omitempty"`
}

type checkoutCategory struct {
	Slug string `json:"slug"`
}

type checkoutCartItem struct {
	ID         int                `json:"id"`
	Key        string             `json:"key"`
	Quantity   int                `json:"quantity"`
	Categories []checkoutCategory `json:"categories"`
	Totals     struct {
		LineTotal string `json:"line_total"`
	} `json:"totals"`
}

type checkoutCart struct {
	Items      []checkoutCartItem `json:"items"`
	Extensions json.RawMessage    `json:"extensions"`
	Totals     struct {
		CurrencyMinorUnit int `json:"currency_minor_unit"`
	} `json:"totals"`
}

type checkoutAddress struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Address1  string `json:"address_1"`
	Address2  string `json:"address_2"`
	City      string `json:"city"`
	State     string `json:"state"`
	Postcode  string `json:"postcode"`
	Country   string `json:"country"`
	Email     string `json:"email,omitempty"`
	Phone     string `json:"phone"`
}

type checkoutForwardRequest struct {
	BillingAddress  checkoutAddress `json:"billing_address"`
	ShippingAddress checkoutAddress `json:"shipping_address"`
	PaymentMethod   string          `json:"payment_method"`
	CustomerNote    string          `json:"customer_note"`
	CreateAccount   bool            `json:"create_account"`
}

type checkoutPaymentResult struct {
	PaymentStatus string `json:"payment_status"`
	RedirectURL   string `json:"redirect_url"`
	QRURL         string `json:"qr_url,omitempty"`
}

type checkoutOrderResponse struct {
	OrderID       int                   `json:"order_id"`
	OrderNumber   *string               `json:"order_number,omitempty"`
	Status        string                `json:"status"`
	PaymentMethod string                `json:"payment_method"`
	OrderKey      string                `json:"order_key"`
	PaymentResult checkoutPaymentResult `json:"payment_result"`
}

var checkoutAllowedErrors = map[string]bool{
	"woocommerce_rest_checkout_missing_payment_method": true,
	"woocommerce_rest_checkout_invalid_payment_method": true,
	"woocommerce_rest_cart_empty":                      true,
	"woocommerce_rest_invalid_address":                 true,
	"woocommerce_rest_checkout_empty_cart":             true,
}

var checkoutAllowedPaymentMethods = map[string]bool{
	"cod":                  true,
	"omise":                true,
	"omise_promptpay":      true,
	"omise_rabbit_linepay": true,
	"omise_truemoney":      true,
}

var checkoutOmiseMethods = map[string]bool{
	"omise":                true,
	"omise_promptpay":      true,
	"omise_rabbit_linepay": true,
	"omise_truemoney":      true,
}

func checkoutOmiseMethod(method string) bool {
	return checkoutOmiseMethods[method]
}

func (s *Server) checkoutRoutes(mux *http.ServeMux) {
	if s.cart == nil {
		return
	}
	s.registerGuestOTPRoutes(mux)
	if s.checkoutGuard == nil {
		s.checkoutGuard = checkoutguard.NewMemory() // main swaps in the Postgres guard when a database is configured
	}
	mux.HandleFunc("POST /api/checkout", s.guardedCheckout)
}

func (s *Server) checkoutPost(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	token := r.Header.Get("Cart-Token")
	if token == "" {
		writeError(w, http.StatusBadRequest, "invalid cart token")
		return
	}
	if !cartTokenOK(w, r) {
		return
	}
	var req checkoutRequest
	if !checkoutDecodeJSON(w, r, &req) {
		return
	}
	if !checkoutValidate(w, req) {
		return
	}
	if !s.guestPhoneVerified(r, req.Phone) {
		writeError(w, http.StatusForbidden, "phone_verification_required")
		return
	}
	if req.Email == "" {
		req.Email = checkoutPhoneDigits(req.Phone) + "@guest.invalid"
	}
	if checkoutOmiseMethod(req.PaymentMethod) && !s.omiseConfigured() {
		writeError(w, http.StatusServiceUnavailable, "payment_unavailable")
		return
	}
	if s.cart == nil {
		s.upstreamError(w, errors.New("cart client not configured"))
		return
	}
	res, err := s.cart.Do(r.Context(), http.MethodGet, "/cart", token, nil)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	if res.Status != http.StatusOK {
		if res.Status == http.StatusUnauthorized && token != "" {
			writeError(w, http.StatusBadRequest, "invalid cart token")
			return
		}
		s.upstreamError(w, errors.New("cart upstream failure"))
		return
	}
	var cart checkoutCart
	if err := json.Unmarshal(res.Body, &cart); err != nil {
		s.upstreamError(w, err)
		return
	}
	if len(cart.Items) == 0 {
		writeError(w, http.StatusBadRequest, "empty cart")
		return
	}
	_, violated, err := s.redeemViolation(r.Context(), cart)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	if violated {
		writeError(w, http.StatusUnprocessableEntity, "redeem_threshold_not_met")
		return
	}
	address := checkoutAddress{
		FirstName: req.FirstName,
		LastName:  req.LastName,
		Address1:  req.Address1,
		Address2:  req.Address2,
		City:      req.City,
		State:     req.State,
		Postcode:  req.Postcode,
		Country:   "TH",
		Email:     req.Email,
		Phone:     req.Phone,
	}
	shipping := address
	shipping.Email = ""
	billing := address
	if req.Billing != nil {
		billing.FirstName = req.Billing.FirstName
		billing.LastName = req.Billing.LastName
		billing.Address1 = req.Billing.Address1
		billing.Address2 = req.Billing.Address2
		billing.City = req.Billing.City
		billing.State = req.Billing.State
		billing.Postcode = req.Billing.Postcode
		billing.Phone = req.Billing.Phone
	}
	paymentMethod := req.PaymentMethod
	if checkoutOmiseMethod(req.PaymentMethod) {
		paymentMethod = "rea_omise"
	}
	body, err := json.Marshal(checkoutForwardRequest{
		BillingAddress:  billing,
		ShippingAddress: shipping,
		PaymentMethod:   paymentMethod,
		CustomerNote:    req.CustomerNote,
		CreateAccount:   false,
	})
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	res, err = s.cart.Do(s.checkoutCustomerContextWithMarketing(r, req.MarketingOptIn), http.MethodPost, "/checkout", token, body)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	if res.Status >= 200 && res.Status < 300 {
		var out checkoutOrderResponse
		if err := json.Unmarshal(res.Body, &out); err != nil {
			s.upstreamError(w, err)
			return
		}
		if res.Token != "" {
			w.Header().Set("Cart-Token", res.Token)
		}
		if checkoutOmiseMethod(req.PaymentMethod) {
			s.checkoutOmise(w, r, req, out)
			return
		}
		if out.PaymentResult.RedirectURL != "" {
			out.PaymentResult.RedirectURL = checkoutStorefrontRedirectURL(out.PaymentResult.RedirectURL, s.wooBaseURL)
		}
		writeJSON(w, http.StatusOK, out)
		return
	}
	if res.Status >= 400 && res.Status < 500 {
		var e struct {
			Code string `json:"code"`
		}
		if json.Unmarshal(res.Body, &e) == nil {
			if checkoutAllowedError(e.Code) {
				if res.Token != "" {
					w.Header().Set("Cart-Token", res.Token)
				}
				writeError(w, res.Status, e.Code)
				return
			}
			if checkoutPaymentFailure(e.Code) {
				if res.Token != "" {
					w.Header().Set("Cart-Token", res.Token)
				}
				writeError(w, http.StatusPaymentRequired, "payment_failed")
				return
			}
		}
	}
	s.upstreamError(w, errors.New("checkout upstream failure"))
}

func checkoutRedeemEligibility(raw json.RawMessage) map[int]bool {
	eligible := map[int]bool{}
	if len(raw) == 0 {
		return eligible
	}
	var payload struct {
		Rea struct {
			Redeem []struct {
				ID       int  `json:"id"`
				Eligible bool `json:"eligible"`
			} `json:"redeem"`
		} `json:"rea"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		return eligible
	}
	for _, item := range payload.Rea.Redeem {
		eligible[item.ID] = item.Eligible
	}
	return eligible
}

func (s *Server) redeemViolation(ctx context.Context, cart checkoutCart) (keys []string, violated bool, err error) {
	redeemIDs, err := s.redeemProductIDs(ctx)
	if err != nil {
		return nil, false, err
	}
	eligible := checkoutRedeemEligibility(cart.Extensions)
	unlisted := []string{}
	nonRedeem := 0
	for _, item := range cart.Items {
		lineTotal, err := strconv.Atoi(item.Totals.LineTotal)
		if err != nil {
			return nil, false, err
		}
		if checkoutHasCategory(item.Categories, "redeem") || redeemIDs[item.ID] {
			if ok, listed := eligible[item.ID]; listed {
				if !ok {
					keys = append(keys, item.Key)
					violated = true
				}
			} else {
				unlisted = append(unlisted, item.Key)
			}
		} else {
			nonRedeem += lineTotal
		}
	}
	if len(unlisted) > 0 {
		minor := cart.Totals.CurrencyMinorUnit
		if minor < 0 {
			minor = 0
		}
		threshold := s.redeemMinBaht(ctx)
		for i := 0; i < minor; i++ {
			threshold *= 10
		}
		if nonRedeem < threshold {
			keys = append(keys, unlisted...)
			violated = true
		}
	}
	return keys, violated, nil
}

func checkoutDecodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, checkoutMaxBody)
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

func checkoutValidate(w http.ResponseWriter, req checkoutRequest) bool {
	if req.Email != "" && !checkoutValidEmail(req.Email) {
		writeError(w, http.StatusBadRequest, "invalid email")
		return false
	}
	if !checkoutValidPhone(req.Phone) {
		writeError(w, http.StatusBadRequest, "invalid phone")
		return false
	}
	if strings.TrimSpace(req.FirstName) == "" || utf8.RuneCountInString(req.FirstName) > 100 {
		writeError(w, http.StatusBadRequest, "invalid first_name")
		return false
	}
	if strings.TrimSpace(req.LastName) == "" || utf8.RuneCountInString(req.LastName) > 100 {
		writeError(w, http.StatusBadRequest, "invalid last_name")
		return false
	}
	if strings.TrimSpace(req.Address1) == "" || utf8.RuneCountInString(req.Address1) > 200 {
		writeError(w, http.StatusBadRequest, "invalid address_1")
		return false
	}
	if utf8.RuneCountInString(req.Address2) > 100 {
		writeError(w, http.StatusBadRequest, "invalid address_2")
		return false
	}
	if strings.TrimSpace(req.City) == "" || utf8.RuneCountInString(req.City) > 100 {
		writeError(w, http.StatusBadRequest, "invalid city")
		return false
	}
	if !checkoutValidState(req.State) {
		writeError(w, http.StatusBadRequest, "invalid state")
		return false
	}
	if !checkoutValidPostcode(req.Postcode) {
		writeError(w, http.StatusBadRequest, "invalid postcode")
		return false
	}
	if req.Billing != nil && !checkoutValidBilling(*req.Billing) {
		writeError(w, http.StatusBadRequest, "invalid billing")
		return false
	}
	if !checkoutAllowedPaymentMethods[req.PaymentMethod] {
		writeError(w, http.StatusBadRequest, "invalid payment_method")
		return false
	}
	if !checkoutValidatePayment(w, req) {
		return false
	}
	if utf8.RuneCountInString(req.CustomerNote) > 500 {
		writeError(w, http.StatusBadRequest, "invalid customer_note")
		return false
	}
	return true
}

func checkoutValidBilling(b checkoutBillingRequest) bool {
	if !checkoutValidPhone(b.Phone) {
		return false
	}
	if strings.TrimSpace(b.FirstName) == "" || utf8.RuneCountInString(b.FirstName) > 100 {
		return false
	}
	if strings.TrimSpace(b.LastName) == "" || utf8.RuneCountInString(b.LastName) > 100 {
		return false
	}
	if strings.TrimSpace(b.Address1) == "" || utf8.RuneCountInString(b.Address1) > 200 {
		return false
	}
	if utf8.RuneCountInString(b.Address2) > 100 {
		return false
	}
	if strings.TrimSpace(b.City) == "" || utf8.RuneCountInString(b.City) > 100 {
		return false
	}
	if !checkoutValidState(b.State) {
		return false
	}
	if !checkoutValidPostcode(b.Postcode) {
		return false
	}
	return true
}

func checkoutValidatePayment(w http.ResponseWriter, req checkoutRequest) bool {
	switch req.PaymentMethod {
	case "omise":
		if !checkoutValidOmiseToken(req.OmiseToken) {
			writeError(w, http.StatusBadRequest, "invalid omise_token")
			return false
		}
		if req.TruemoneyPhone != "" {
			writeError(w, http.StatusBadRequest, "invalid truemoney_phone")
			return false
		}
	case "omise_promptpay":
		if req.OmiseToken != "" || req.Bank != "" || req.TruemoneyPhone != "" {
			writeError(w, http.StatusBadRequest, "invalid request")
			return false
		}
	case "omise_rabbit_linepay":
		if req.OmiseToken != "" || req.Bank != "" || req.TruemoneyPhone != "" {
			writeError(w, http.StatusBadRequest, "invalid request")
			return false
		}
	case "omise_truemoney":
		if !checkoutValidTruemoneyPhone(req.TruemoneyPhone) {
			writeError(w, http.StatusBadRequest, "invalid truemoney_phone")
			return false
		}
		if req.OmiseToken != "" || req.Bank != "" {
			writeError(w, http.StatusBadRequest, "invalid request")
			return false
		}
	default:
		if req.OmiseToken != "" || req.Bank != "" || req.TruemoneyPhone != "" {
			writeError(w, http.StatusBadRequest, "invalid request")
			return false
		}
	}
	return true
}

func checkoutValidOmiseToken(s string) bool {
	const prefix = "tokn_"
	if !strings.HasPrefix(s, prefix) {
		return false
	}
	suffix := s[len(prefix):]
	if len(suffix) < 6 || len(suffix) > 100 {
		return false
	}
	for i := 0; i < len(suffix); i++ {
		b := suffix[i]
		switch {
		case b >= 'A' && b <= 'Z':
		case b >= 'a' && b <= 'z':
		case b >= '0' && b <= '9':
		case b == '_':
		default:
			return false
		}
	}
	return true
}

func checkoutValidTruemoneyPhone(s string) bool {
	if len(s) != 10 || s[0] != '0' {
		return false
	}
	for i := 1; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func checkoutPaymentFailure(code string) bool {
	return strings.HasPrefix(code, "woocommerce_rest_checkout_payment_") ||
		code == "woocommerce_rest_payment_error" ||
		code == "payment_failed"
}

func checkoutSafeRedirectURL(raw, wooBaseURL string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return ""
	}
	if strings.EqualFold(u.Scheme, "https") {
		return raw
	}
	if !strings.EqualFold(u.Scheme, "http") {
		return ""
	}
	base, err := url.Parse(wooBaseURL)
	if err != nil || base.Host == "" {
		return ""
	}
	if strings.EqualFold(u.Host, base.Host) {
		return raw
	}
	return ""
}

func checkoutValidEmail(s string) bool {
	if len(s) > 254 || strings.Count(s, "@") != 1 {
		return false
	}
	at := strings.IndexByte(s, '@')
	if at <= 0 || at >= len(s)-1 {
		return false
	}
	dot := strings.LastIndexByte(s, '.')
	return dot > at+1 && dot < len(s)-1
}

func checkoutValidPhone(s string) bool {
	n := 0
	for i := 0; i < len(s); i++ {
		switch s[i] {
		case ' ', '(', ')', '+', '-':
			continue
		}
		if s[i] < '0' || s[i] > '9' {
			return false
		}
		n++
	}
	return n == 9 || n == 10
}

func checkoutValidPostcode(s string) bool {
	if len(s) != 5 {
		return false
	}
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func checkoutValidState(s string) bool {
	if len(s) != 5 || s[0] != 'T' || s[1] != 'H' || s[2] != '-' {
		return false
	}
	return s[3] >= '0' && s[3] <= '9' && s[4] >= '0' && s[4] <= '9'
}

func checkoutHasCategory(categories []checkoutCategory, slug string) bool {
	for _, c := range categories {
		if c.Slug == slug {
			return true
		}
	}
	return false
}

func checkoutAllowedError(code string) bool {
	return cartAllowedErrors[code] || checkoutAllowedErrors[code]
}

func (s *Server) redeemProductIDs(ctx context.Context) (map[int]bool, error) {
	ids := map[int]bool{}
	if s.up == nil {
		return ids, nil
	}
	catIDs, err := s.resolveSlugs(ctx, "/products/categories", "redeem")
	if err != nil {
		return nil, err
	}
	if len(catIDs) == 0 {
		return ids, nil
	}
	q := url.Values{}
	q.Set("category", catIDs[0])
	q.Set("per_page", "100")
	q.Set("_fields", "id")
	res, err := s.up.Get(ctx, "/products", q)
	if err != nil {
		return nil, err
	}
	var products []struct {
		ID int `json:"id"`
	}
	if err := json.Unmarshal(res.Body, &products); err != nil {
		return nil, err
	}
	for _, p := range products {
		ids[p.ID] = true
	}
	return ids, nil
}

func (s *Server) redeemMinBaht(ctx context.Context) int {
	const def = 2000
	if s.up == nil {
		return def
	}
	res, err := s.up.Get(ctx, SettingsPath, nil)
	if err != nil {
		return def
	}
	var settings struct {
		RedeemMinAmount int `json:"redeemMinAmount"`
	}
	if err := json.Unmarshal(res.Body, &settings); err != nil {
		return def
	}
	if settings.RedeemMinAmount <= 0 {
		return def
	}
	return settings.RedeemMinAmount
}
