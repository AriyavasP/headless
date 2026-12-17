// Package wporder provides a client for the trusted order endpoints of the
// rea/v1 WordPress plugin REST API.
//
// It is intended for trusted server-to-server communication and authenticates
// requests with the X-REA-Secret header.
//
// The Mock implementation is for development and tests only. It must not be
// used when WOOCOMMERCE_BASE_URL is set.
package wporder

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var (
	ErrNotFound       = errors.New("wporder: not found")
	ErrAmountMismatch = errors.New("wporder: amount mismatch")
	ErrChargeMismatch = errors.New("wporder: charge mismatch")
	ErrUnavailable    = errors.New("wporder: unavailable")
)

type Order struct {
	ID            int         `json:"id"`
	Number        string      `json:"number"`
	Status        string      `json:"status"`
	PaymentMethod string      `json:"payment_method"`
	Currency      string      `json:"currency"`
	TotalMinor    int         `json:"total_minor"`
	ChargeID      string      `json:"charge_id"`
	Detail        OrderDetail `json:"detail"`
}

type OrderItem struct {
	Name       string `json:"name"`
	Quantity   int    `json:"quantity"`
	TotalMinor int    `json:"total_minor"`
	Image      string `json:"image"`
}

type OrderPartyFields struct {
	Address1 string `json:"address_1"`
	Address2 string `json:"address_2"`
	City     string `json:"city"`
	State    string `json:"state"`
	Postcode string `json:"postcode"`
}

type OrderParty struct {
	Name   string           `json:"name"`
	Lines  []string         `json:"lines"`
	Fields OrderPartyFields `json:"fields"`
	Phone  string           `json:"phone"`
	Email  string           `json:"email"`
}

type OrderDetail struct {
	Date          string      `json:"date"`
	Items         []OrderItem `json:"items"`
	SubtotalMinor int         `json:"subtotal_minor"`
	DiscountMinor int         `json:"discount_minor"`
	ShippingMinor int         `json:"shipping_minor"`
	ShippingTitle string      `json:"shipping_title"`
	Billing       OrderParty  `json:"billing"`
	Shipping      OrderParty  `json:"shipping"`
}

type Outcome string

const (
	OutcomePending Outcome = "pending"
	OutcomePaid    Outcome = "paid"
	OutcomeFailed  Outcome = "failed"
)

type Client interface {
	Order(ctx context.Context, id int, key string) (Order, error)
	ReportPayment(ctx context.Context, id int, key string, outcome Outcome, chargeID string, amountMinor int) (status string, err error)
}

const maxBody = 64 * 1024

var (
	orderKeyPattern = regexp.MustCompile(`^wc_order_[A-Za-z0-9]{6,40}$`)
	chargeIDPattern = regexp.MustCompile(`^chrg_[A-Za-z0-9_]{6,64}$`)
)

type HTTPClient struct {
	base   string
	secret string
	client *http.Client
}

func NewHTTPClient(base, secret string, timeout time.Duration, rt http.RoundTripper) *HTTPClient {
	if rt == nil {
		rt = http.DefaultTransport
	}
	return &HTTPClient{
		base:   strings.TrimRight(base, "/"),
		secret: secret,
		client: &http.Client{
			Timeout:   timeout,
			Transport: rt,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}
}

func (c *HTTPClient) disabled() bool {
	return c.base == "" || c.secret == ""
}

func (c *HTTPClient) do(ctx context.Context, method, path string, in any) (int, []byte, error) {
	if c.disabled() {
		return 0, nil, ErrUnavailable
	}

	var body io.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return 0, nil, ErrUnavailable
		}
		body = bytes.NewReader(b)
	}

	url := c.base + "/wp-json/rea/v1" + path
	req, err := http.NewRequestWithContext(ctx, method, url, body)
	if err != nil {
		return 0, nil, ErrUnavailable
	}
	req.Header.Set("X-REA-Secret", c.secret)
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := c.client.Do(req)
	if err != nil {
		return 0, nil, ErrUnavailable
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxBody+1))
	if err != nil {
		return resp.StatusCode, nil, ErrUnavailable
	}
	if len(data) > maxBody {
		return resp.StatusCode, nil, ErrUnavailable
	}

	return resp.StatusCode, data, nil
}

func validateOrderRequest(id int, key string) error {
	if id <= 0 || !orderKeyPattern.MatchString(key) {
		return ErrUnavailable
	}
	return nil
}

func validatePaymentRequest(id int, key string, outcome Outcome, chargeID string, amountMinor int) error {
	if id <= 0 || !orderKeyPattern.MatchString(key) {
		return ErrUnavailable
	}
	switch outcome {
	case OutcomePending, OutcomePaid, OutcomeFailed:
	default:
		return ErrUnavailable
	}
	if chargeID != "" && !chargeIDPattern.MatchString(chargeID) {
		return ErrUnavailable
	}
	if amountMinor < 0 {
		return ErrUnavailable
	}
	if outcome == OutcomePaid && (amountMinor <= 0 || chargeID == "") {
		return ErrUnavailable
	}
	return nil
}

func statusError(code int) error {
	if code == http.StatusNotFound {
		return ErrNotFound
	}
	return ErrUnavailable
}

func paymentError(code int, data []byte) error {
	if code != http.StatusConflict {
		return statusError(code)
	}

	var wire struct {
		Error string `json:"error"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return ErrUnavailable
	}
	switch wire.Error {
	case "amount_mismatch":
		return ErrAmountMismatch
	case "charge_mismatch":
		return ErrChargeMismatch
	}
	return ErrUnavailable
}

func (c *HTTPClient) Order(ctx context.Context, id int, key string) (Order, error) {
	if err := validateOrderRequest(id, key); err != nil {
		return Order{}, err
	}

	path := "/orders/" + strconv.Itoa(id) + "?order_key=" + url.QueryEscape(key)
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return Order{}, err
	}
	if code != http.StatusOK {
		return Order{}, statusError(code)
	}

	var order Order
	if err := json.Unmarshal(data, &order); err != nil {
		return Order{}, ErrUnavailable
	}
	return order, nil
}

type paymentRequest struct {
	OrderKey    string  `json:"order_key"`
	Outcome     Outcome `json:"outcome"`
	ChargeID    string  `json:"charge_id"`
	AmountMinor int     `json:"amount_minor"`
}

func (c *HTTPClient) ReportPayment(ctx context.Context, id int, key string, outcome Outcome, chargeID string, amountMinor int) (string, error) {
	if err := validatePaymentRequest(id, key, outcome, chargeID, amountMinor); err != nil {
		return "", err
	}

	path := "/orders/" + strconv.Itoa(id) + "/payment"
	code, data, err := c.do(ctx, http.MethodPost, path, paymentRequest{
		OrderKey:    key,
		Outcome:     outcome,
		ChargeID:    chargeID,
		AmountMinor: amountMinor,
	})
	if err != nil {
		return "", err
	}
	if code != http.StatusOK {
		return "", paymentError(code, data)
	}

	var wire struct {
		ID     int    `json:"id"`
		Status string `json:"status"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return "", ErrUnavailable
	}
	return wire.Status, nil
}

var _ Client = (*HTTPClient)(nil)
