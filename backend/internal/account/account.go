package account

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

var (
	ErrNotFound      = errors.New("account: not found")
	ErrWrongPassword = errors.New("account: wrong password")
	ErrEmailTaken    = errors.New("account: email taken")
	ErrUnavailable   = errors.New("account: unavailable")
)

type InvalidError struct {
	Field string
}

func (e InvalidError) Error() string {
	return "account: invalid field " + e.Field
}

type Address struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Address1  string `json:"address_1"`
	Address2  string `json:"address_2"`
	City      string `json:"city"`
	State     string `json:"state"`
	Postcode  string `json:"postcode"`
	Phone     string `json:"phone"`
	Email     string `json:"email"`
}

type OrderSummary struct {
	ID          int    `json:"id"`
	Number      string `json:"number"`
	Date        string `json:"date"`
	Status      string `json:"status"`
	StatusLabel string `json:"status_label"`
	ItemCount   int    `json:"item_count"`
	TotalMinor  int    `json:"total_minor"`
	Currency    string `json:"currency"`
}

type OrderList struct {
	Items      []OrderSummary `json:"items"`
	Total      int            `json:"total"`
	TotalPages int            `json:"total_pages"`
}

type OrderLine struct {
	Name       string  `json:"name"`
	Quantity   int     `json:"quantity"`
	TotalMinor int     `json:"total_minor"`
	Image      *string `json:"image"`
}

type OrderDetail struct {
	OrderSummary
	Lines              []OrderLine `json:"lines"`
	Billing            Address     `json:"billing"`
	Shipping           Address     `json:"shipping"`
	PaymentMethodTitle string      `json:"payment_method_title"`
	PayKey             *string     `json:"pay_key"`
}

type Addresses struct {
	Billing  Address `json:"billing"`
	Shipping Address `json:"shipping"`
}

type Profile struct {
	FirstName   string  `json:"first_name"`
	LastName    string  `json:"last_name"`
	DisplayName string  `json:"display_name"`
	Email       string  `json:"email"`
	BirthDate   *string `json:"birth_date"`
}

type ProfileUpdate struct {
	FirstName       string  `json:"first_name"`
	LastName        string  `json:"last_name"`
	DisplayName     string  `json:"display_name"`
	Email           string  `json:"email"`
	BirthDate       *string `json:"birth_date"`
	CurrentPassword *string `json:"current_password"`
	NewPassword     *string `json:"new_password"`
}

type MemberCoupon struct {
	ID           int     `json:"id"`
	Code         string  `json:"code"`
	Name         string  `json:"name"`
	DiscountType string  `json:"discountType"`
	Amount       float64 `json:"amount"`
	MinSpend     float64 `json:"minSpend"`
	ExpiresAt    *string `json:"expiresAt"`
}

type CouponOffer struct {
	Status   string `json:"status"`
	Reason   string `json:"reason"`
	Amount   int    `json:"amount"`
	MinSpend int    `json:"minSpend"`
	Month    int    `json:"month,omitempty"`
}

type MemberCoupons struct {
	Items    []MemberCoupon `json:"items"`
	NewUser  CouponOffer    `json:"newUser"`
	Birthday CouponOffer    `json:"birthday"`
	Claimed  *bool          `json:"claimed,omitempty"`
}

func (m MemberCoupons) MarshalJSON() ([]byte, error) {
	type wire MemberCoupons
	if m.Items == nil {
		m.Items = []MemberCoupon{}
	}
	return json.Marshal(wire(m))
}

type Client interface {
	Orders(ctx context.Context, uid int64, page, perPage int) (OrderList, error)
	Order(ctx context.Context, uid, orderID int64) (OrderDetail, error)
	Addresses(ctx context.Context, uid int64) (Addresses, error)
	SaveAddress(ctx context.Context, uid int64, kind string, a Address) (Addresses, error)
	Profile(ctx context.Context, uid int64) (Profile, error)
	SaveProfile(ctx context.Context, uid int64, in ProfileUpdate) (Profile, error)
	Coupons(ctx context.Context, uid int64) (MemberCoupons, error)
	ClaimCoupon(ctx context.Context, uid int64, kind string) (MemberCoupons, error)
}

type HTTPClient struct {
	base   string
	secret string
	client *http.Client
}

func NewHTTPClient(baseURL, secret string, timeout time.Duration, rt http.RoundTripper) *HTTPClient {
	if rt == nil {
		rt = http.DefaultTransport
	}
	return &HTTPClient{
		base:   strings.TrimRight(baseURL, "/"),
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

const maxBody = 64 * 1024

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

func accountError(code int, data []byte) error {
	if code == http.StatusNotFound {
		return ErrNotFound
	}
	if code == http.StatusForbidden {
		var wire struct {
			Code string `json:"code"`
		}
		if json.Unmarshal(data, &wire) == nil && wire.Code == "wrong_password" {
			return ErrWrongPassword
		}
	}
	if code == http.StatusConflict {
		var wire struct {
			Code string `json:"code"`
		}
		if json.Unmarshal(data, &wire) == nil && wire.Code == "email_taken" {
			return ErrEmailTaken
		}
	}
	if code == http.StatusUnprocessableEntity {
		var wire struct {
			Code  string `json:"code"`
			Field string `json:"field"`
		}
		if json.Unmarshal(data, &wire) == nil && wire.Code == "invalid" {
			return InvalidError{Field: wire.Field}
		}
	}
	return ErrUnavailable
}

func (c *HTTPClient) Orders(ctx context.Context, uid int64, page, perPage int) (OrderList, error) {
	q := url.Values{}
	q.Set("page", strconv.Itoa(page))
	q.Set("per_page", strconv.Itoa(perPage))
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/orders?" + q.Encode()
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return OrderList{}, err
	}
	if code != http.StatusOK {
		return OrderList{}, accountError(code, data)
	}
	var list OrderList
	if err := json.Unmarshal(data, &list); err != nil {
		return OrderList{}, ErrUnavailable
	}
	return list, nil
}

func (c *HTTPClient) Order(ctx context.Context, uid, orderID int64) (OrderDetail, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/orders/" + strconv.FormatInt(orderID, 10)
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return OrderDetail{}, err
	}
	if code != http.StatusOK {
		return OrderDetail{}, accountError(code, data)
	}
	var detail OrderDetail
	if err := json.Unmarshal(data, &detail); err != nil {
		return OrderDetail{}, ErrUnavailable
	}
	return detail, nil
}

func (c *HTTPClient) Addresses(ctx context.Context, uid int64) (Addresses, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/addresses"
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return Addresses{}, err
	}
	if code != http.StatusOK {
		return Addresses{}, accountError(code, data)
	}
	var addrs Addresses
	if err := json.Unmarshal(data, &addrs); err != nil {
		return Addresses{}, ErrUnavailable
	}
	return addrs, nil
}

func (c *HTTPClient) SaveAddress(ctx context.Context, uid int64, kind string, a Address) (Addresses, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/addresses"
	body := struct {
		Kind    string  `json:"kind"`
		Address Address `json:"address"`
	}{Kind: kind, Address: a}
	code, data, err := c.do(ctx, http.MethodPut, path, body)
	if err != nil {
		return Addresses{}, err
	}
	if code != http.StatusOK {
		return Addresses{}, accountError(code, data)
	}
	var addrs Addresses
	if err := json.Unmarshal(data, &addrs); err != nil {
		return Addresses{}, ErrUnavailable
	}
	return addrs, nil
}

func (c *HTTPClient) Profile(ctx context.Context, uid int64) (Profile, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/profile"
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return Profile{}, err
	}
	if code != http.StatusOK {
		return Profile{}, accountError(code, data)
	}
	var p Profile
	if err := json.Unmarshal(data, &p); err != nil {
		return Profile{}, ErrUnavailable
	}
	return p, nil
}

func (c *HTTPClient) SaveProfile(ctx context.Context, uid int64, in ProfileUpdate) (Profile, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/profile"
	code, data, err := c.do(ctx, http.MethodPut, path, in)
	if err != nil {
		return Profile{}, err
	}
	if code != http.StatusOK {
		return Profile{}, accountError(code, data)
	}
	var p Profile
	if err := json.Unmarshal(data, &p); err != nil {
		return Profile{}, ErrUnavailable
	}
	return p, nil
}

func (c *HTTPClient) Coupons(ctx context.Context, uid int64) (MemberCoupons, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/coupons"
	code, data, err := c.do(ctx, http.MethodGet, path, nil)
	if err != nil {
		return MemberCoupons{}, err
	}
	if code != http.StatusOK {
		return MemberCoupons{}, accountError(code, data)
	}
	var coupons MemberCoupons
	if err := json.Unmarshal(data, &coupons); err != nil {
		return MemberCoupons{}, ErrUnavailable
	}
	return coupons, nil
}

func (c *HTTPClient) ClaimCoupon(ctx context.Context, uid int64, kind string) (MemberCoupons, error) {
	path := "/customers/" + strconv.FormatInt(uid, 10) + "/coupons/claim"
	body := struct {
		Type string `json:"type"`
	}{Type: kind}
	code, data, err := c.do(ctx, http.MethodPost, path, body)
	if err != nil {
		return MemberCoupons{}, err
	}
	if code != http.StatusOK {
		return MemberCoupons{}, accountError(code, data)
	}
	var coupons MemberCoupons
	if err := json.Unmarshal(data, &coupons); err != nil {
		return MemberCoupons{}, ErrUnavailable
	}
	return coupons, nil
}

var _ Client = (*HTTPClient)(nil)
