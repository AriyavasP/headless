package mock

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"sync"

	"headless/backend/internal/config"
	"headless/backend/internal/woo"
)

const (
	mockCartMaxCarts    = 1000
	mockCartMaxQuantity = 9999
)

type mockCartLine struct {
	Key       string
	ProductID int
	Quantity  int
}

type mockCartState struct {
	Token  string
	Items  map[string]*mockCartLine
	Order  []string // line keys in the order they were added
	Coupon bool
}

var (
	mockCartMu       sync.Mutex
	mockCartStore    = map[string]*mockCartState{}
	mockCartSeq      uint64
	mockCartOrderSeq = 1000
)

func NewCartClient(cfg config.Config) *woo.CartClient {
	cfg.WooBaseURL = "http://mock.invalid"
	return woo.NewCartClient(cfg, handlerTransport{loadMockShop()})
}

func (s *mockShop) serveCart(w http.ResponseWriter, r *http.Request, path string) {
	w.Header().Set("Content-Type", "application/json")
	mockCartMu.Lock()
	defer mockCartMu.Unlock()

	cart := mockCartGetOrCreateLocked(r.Header.Get("Cart-Token"))
	w.Header().Set("Cart-Token", cart.Token)

	switch path {
	case "/cart":
		mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
	case "/cart/add-item":
		s.mockCartAddItem(w, r, cart)
	case "/cart/update-item":
		s.mockCartUpdateItem(w, r, cart)
	case "/cart/remove-item":
		s.mockCartRemoveItem(w, r, cart)
	case "/cart/apply-coupon":
		s.mockCartApplyCoupon(w, r, cart)
	case "/cart/remove-coupon":
		s.mockCartRemoveCoupon(w, r, cart)
	case "/cart/update-customer":
		s.mockCartUpdateCustomer(w, r, cart)
	case "/cart/select-shipping-rate":
		s.mockCartSelectShippingRate(w, r, cart)
	case "/checkout":
		s.mockCartCheckout(w, r, cart)
	default:
		http.NotFound(w, r)
	}
}

type mockCartImage struct {
	ID  int    `json:"id"`
	Src string `json:"src"`
	Alt string `json:"alt"`
}

type mockCartPrices struct {
	Price             string `json:"price"`
	RegularPrice      string `json:"regular_price"`
	SalePrice         string `json:"sale_price"`
	CurrencyCode      string `json:"currency_code"`
	CurrencyMinorUnit int    `json:"currency_minor_unit"`
}

type mockCartItemTotals struct {
	LineSubtotal      string `json:"line_subtotal"`
	LineTotal         string `json:"line_total"`
	CurrencyCode      string `json:"currency_code"`
	CurrencyMinorUnit int    `json:"currency_minor_unit"`
}

type mockCartItem struct {
	Key       string             `json:"key"`
	ID        int                `json:"id"`
	Quantity  int                `json:"quantity"`
	Name      string             `json:"name"`
	Permalink string             `json:"permalink"`
	Images    []mockCartImage    `json:"images"`
	Prices    mockCartPrices     `json:"prices"`
	Totals    mockCartItemTotals `json:"totals"`
}

type mockCartCouponTotals struct {
	TotalDiscount     string `json:"total_discount"`
	CurrencyCode      string `json:"currency_code"`
	CurrencyMinorUnit int    `json:"currency_minor_unit"`
}

type mockCartCoupon struct {
	Code   string               `json:"code"`
	Totals mockCartCouponTotals `json:"totals"`
}

type mockCartTotals struct {
	TotalItems        string `json:"total_items"`
	TotalDiscount     string `json:"total_discount"`
	TotalPrice        string `json:"total_price"`
	CurrencyCode      string `json:"currency_code"`
	CurrencyMinorUnit int    `json:"currency_minor_unit"`
}

type mockCartResponse struct {
	Items      []mockCartItem   `json:"items"`
	Coupons    []mockCartCoupon `json:"coupons"`
	ItemsCount int              `json:"items_count"`
	Totals     mockCartTotals   `json:"totals"`
}

type mockCartPaymentResult struct {
	PaymentStatus string `json:"payment_status"`
	RedirectURL   string `json:"redirect_url"`
}

type mockCartCheckoutResponse struct {
	OrderID       int                   `json:"order_id"`
	Status        string                `json:"status"`
	OrderKey      string                `json:"order_key"`
	PaymentMethod string                `json:"payment_method"`
	PaymentResult mockCartPaymentResult `json:"payment_result"`
}

type mockCartProductInfo struct {
	ID            int    `json:"id"`
	Name          string `json:"name"`
	Slug          string `json:"slug"`
	IsInStock     bool   `json:"is_in_stock"`
	IsPurchasable *bool  `json:"is_purchasable"`
	Prices        struct {
		Price             string `json:"price"`
		RegularPrice      string `json:"regular_price"`
		SalePrice         string `json:"sale_price"`
		CurrencyCode      string `json:"currency_code"`
		CurrencyMinorUnit int    `json:"currency_minor_unit"`
	} `json:"prices"`
	Images []struct {
		ID  int    `json:"id"`
		Src string `json:"src"`
		Alt string `json:"alt"`
	} `json:"images"`
}

func (s *mockShop) mockCartProduct(id int) (mockCartProductInfo, bool) {
	for _, p := range s.products {
		if p.ID == id {
			var info mockCartProductInfo
			if err := json.Unmarshal(p.raw, &info); err != nil {
				return mockCartProductInfo{}, false
			}
			return info, true
		}
	}
	return mockCartProductInfo{}, false
}

func (s *mockShop) mockCartBuild(cart *mockCartState) mockCartResponse {
	items := make([]mockCartItem, 0, len(cart.Items))
	coupons := make([]mockCartCoupon, 0)
	currency := "THB"
	minor := 2
	var totalItems int64
	var totalQty int

	for _, key := range cart.Order {
		line, ok := cart.Items[key]
		if !ok {
			continue // removed
		}
		p, ok := s.mockCartProduct(line.ProductID)
		if !ok {
			continue
		}
		if p.Prices.CurrencyCode != "" {
			currency = p.Prices.CurrencyCode
			minor = p.Prices.CurrencyMinorUnit
		}
		price := mockCartParseMoney(p.Prices.Price)
		lineTotal := price * int64(line.Quantity)
		totalItems += lineTotal
		totalQty += line.Quantity

		images := make([]mockCartImage, 0, len(p.Images))
		for _, im := range p.Images {
			images = append(images, mockCartImage{ID: im.ID, Src: im.Src, Alt: im.Alt})
		}
		items = append(items, mockCartItem{
			Key:       line.Key,
			ID:        p.ID,
			Quantity:  line.Quantity,
			Name:      p.Name,
			Permalink: "/product/" + p.Slug,
			Images:    images,
			Prices: mockCartPrices{
				Price:             p.Prices.Price,
				RegularPrice:      p.Prices.RegularPrice,
				SalePrice:         p.Prices.SalePrice,
				CurrencyCode:      p.Prices.CurrencyCode,
				CurrencyMinorUnit: p.Prices.CurrencyMinorUnit,
			},
			Totals: mockCartItemTotals{
				LineSubtotal:      strconv.FormatInt(lineTotal, 10),
				LineTotal:         strconv.FormatInt(lineTotal, 10),
				CurrencyCode:      p.Prices.CurrencyCode,
				CurrencyMinorUnit: p.Prices.CurrencyMinorUnit,
			},
		})
	}

	var discount int64
	if cart.Coupon {
		discount = totalItems * 10 / 100
		coupons = append(coupons, mockCartCoupon{
			Code: "MOCK10",
			Totals: mockCartCouponTotals{
				TotalDiscount:     strconv.FormatInt(discount, 10),
				CurrencyCode:      currency,
				CurrencyMinorUnit: minor,
			},
		})
	}
	totalPrice := totalItems - discount
	if totalPrice < 0 {
		totalPrice = 0
	}
	return mockCartResponse{
		Items:      items,
		Coupons:    coupons,
		ItemsCount: totalQty,
		Totals: mockCartTotals{
			TotalItems:        strconv.FormatInt(totalItems, 10),
			TotalDiscount:     strconv.FormatInt(discount, 10),
			TotalPrice:        strconv.FormatInt(totalPrice, 10),
			CurrencyCode:      currency,
			CurrencyMinorUnit: minor,
		},
	}
}

func (s *mockShop) mockCartAddItem(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		ID       int `json:"id"`
		Quantity int `json:"quantity"`
	}
	if !mockCartDecode(r, &req) {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_product", "Invalid product.")
		return
	}
	if req.ID <= 0 {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_product", "Invalid product.")
		return
	}
	if req.Quantity < 1 || req.Quantity > mockCartMaxQuantity {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_product_invalid_quantity", "Invalid quantity.")
		return
	}
	p, ok := s.mockCartProduct(req.ID)
	if !ok {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_product", "Invalid product.")
		return
	}
	if p.IsPurchasable != nil && !*p.IsPurchasable {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_product_not_purchasable", "Product not purchasable.")
		return
	}
	if !p.IsInStock {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_product_out_of_stock", "Product out of stock.")
		return
	}
	for _, line := range cart.Items {
		if line.ProductID == req.ID {
			if line.Quantity+req.Quantity > mockCartMaxQuantity {
				mockCartError(w, http.StatusBadRequest, "woocommerce_rest_product_too_many_in_cart", "Too many in cart.")
				return
			}
			line.Quantity += req.Quantity
			mockCartWrite(w, http.StatusCreated, s.mockCartBuild(cart))
			return
		}
	}
	key := mockCartNewKeyLocked(cart)
	cart.Items[key] = &mockCartLine{Key: key, ProductID: req.ID, Quantity: req.Quantity}
	cart.Order = append(cart.Order, key)
	mockCartWrite(w, http.StatusCreated, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartUpdateItem(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		Key      string `json:"key"`
		Quantity int    `json:"quantity"`
	}
	if !mockCartDecode(r, &req) || req.Key == "" {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_key", "Invalid key.")
		return
	}
	if req.Quantity < 1 || req.Quantity > mockCartMaxQuantity {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_product_invalid_quantity", "Invalid quantity.")
		return
	}
	line, ok := cart.Items[req.Key]
	if !ok {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_key", "Invalid key.")
		return
	}
	line.Quantity = req.Quantity
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartRemoveItem(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		Key string `json:"key"`
	}
	if !mockCartDecode(r, &req) || req.Key == "" {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_key", "Invalid key.")
		return
	}
	if _, ok := cart.Items[req.Key]; !ok {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_key", "Invalid key.")
		return
	}
	delete(cart.Items, req.Key)
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartApplyCoupon(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		Code string `json:"code"`
	}
	if !mockCartDecode(r, &req) || req.Code != "MOCK10" {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_coupon_error", "Coupon error.")
		return
	}
	cart.Coupon = true
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartRemoveCoupon(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		Code string `json:"code"`
	}
	if !mockCartDecode(r, &req) || req.Code != "MOCK10" || !cart.Coupon {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_coupon_error", "Coupon error.")
		return
	}
	cart.Coupon = false
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartUpdateCustomer(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		ShippingAddress map[string]any `json:"shipping_address"`
		BillingAddress  map[string]any `json:"billing_address"`
	}
	if !mockCartDecode(r, &req) {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_request", "Invalid request.")
		return
	}
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartSelectShippingRate(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	var req struct {
		PackageID int    `json:"package_id"`
		RateID    string `json:"rate_id"`
	}
	if !mockCartDecode(r, &req) {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_invalid_request", "Invalid request.")
		return
	}
	mockCartWrite(w, http.StatusOK, s.mockCartBuild(cart))
}

func (s *mockShop) mockCartCheckout(w http.ResponseWriter, r *http.Request, cart *mockCartState) {
	if r.Method != http.MethodPost {
		mockCartError(w, http.StatusMethodNotAllowed, "woocommerce_rest_cart_invalid_method", "Method not allowed.")
		return
	}
	var req struct {
		PaymentMethod  string         `json:"payment_method"`
		BillingAddress map[string]any `json:"billing_address"`
	}
	if !mockCartDecode(r, &req) {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_checkout_invalid_payment_method", "Invalid payment method.")
		return
	}
	if len(cart.Items) == 0 {
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_cart_empty", "Cart is empty.")
		return
	}
	pm := req.PaymentMethod
	switch pm {
	case "bacs", "cod", "omise", "omise_promptpay", "omise_truemoney", "omise_mobilebanking", "omise_rabbit_linepay":
	default:
		mockCartError(w, http.StatusBadRequest, "woocommerce_rest_checkout_invalid_payment_method", "Invalid payment method.")
		return
	}
	orderID := mockCartOrderSeq
	mockCartOrderSeq++
	cart.Items = map[string]*mockCartLine{}
	cart.Order = nil
	cart.Coupon = false
	status := "processing"
	if pm == "bacs" {
		status = "on-hold"
	}
	mockCartWrite(w, http.StatusOK, mockCartCheckoutResponse{
		OrderID:       orderID,
		Status:        status,
		OrderKey:      "wc_order_mock" + strconv.Itoa(orderID),
		PaymentMethod: pm,
		PaymentResult: mockCartPaymentResult{
			PaymentStatus: "success",
			RedirectURL:   "",
		},
	})
}

func mockCartGetOrCreateLocked(token string) *mockCartState {
	if token != "" {
		if c, ok := mockCartStore[token]; ok {
			return c
		}
	}
	tok := mockCartNewTokenLocked()
	if len(mockCartStore) >= mockCartMaxCarts {
		for k := range mockCartStore {
			delete(mockCartStore, k)
			break
		}
	}
	c := &mockCartState{Token: tok, Items: map[string]*mockCartLine{}}
	mockCartStore[tok] = c
	return c
}

func mockCartNewTokenLocked() string {
	for {
		b := make([]byte, 16)
		if _, err := rand.Read(b); err == nil {
			tok := hex.EncodeToString(b)
			if _, ok := mockCartStore[tok]; !ok {
				return tok
			}
			continue
		}
		mockCartSeq++
		tok := "cart" + strconv.FormatUint(mockCartSeq, 10)
		if _, ok := mockCartStore[tok]; !ok {
			return tok
		}
	}
}

func mockCartNewKeyLocked(cart *mockCartState) string {
	for {
		b := make([]byte, 16)
		if _, err := rand.Read(b); err == nil {
			key := hex.EncodeToString(b)
			if _, ok := cart.Items[key]; !ok {
				return key
			}
			continue
		}
		mockCartSeq++
		key := "item" + strconv.FormatUint(mockCartSeq, 10)
		if _, ok := cart.Items[key]; !ok {
			return key
		}
	}
}

func mockCartDecode(r *http.Request, dst any) bool {
	if r.Body == nil {
		return false
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	return dec.Decode(dst) == nil
}

func mockCartWrite(w http.ResponseWriter, status int, v any) {
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func mockCartError(w http.ResponseWriter, status int, code, msg string) {
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"code": code, "message": msg})
}

func mockCartParseMoney(s string) int64 {
	n, _ := strconv.ParseInt(s, 10, 64)
	return n
}
