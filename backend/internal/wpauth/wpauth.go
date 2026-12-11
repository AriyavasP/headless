// Package wpauth provides a client for the rea/v1 WordPress plugin REST API.
//
// It is intended for trusted server-to-server communication and authenticates
// requests with the X-REA-Secret header.
//
// The Mock implementation is for development and tests only. It must not be
// used when WOOCOMMERCE_BASE_URL is set.
package wpauth

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	ErrInvalidCredentials = errors.New("wpauth: invalid credentials")
	ErrRegisterFailed     = errors.New("wpauth: register failed")
	ErrInvalidToken       = errors.New("wpauth: invalid token")
	ErrNotFound           = errors.New("wpauth: not found")
	ErrUnavailable        = errors.New("wpauth: unavailable")
)

type User struct {
	ID          int    `json:"id"`
	DisplayName string `json:"display_name"`
}

type Lookup struct {
	ID              int  `json:"id"`
	Found           bool `json:"found"`
	AutoLinkAllowed bool `json:"auto_link_allowed"`
}

type Client interface {
	Login(ctx context.Context, email, password string) (User, error)
	Register(ctx context.Context, email, password string) (User, error)
	RegisterOAuth(ctx context.Context, email, password string, emailVerified bool) (User, error)
	Signup(ctx context.Context, email string) error
	CompleteSignup(ctx context.Context, id int, token, password string) (User, error)
	Lookup(ctx context.Context, email string) (Lookup, error)
	User(ctx context.Context, id int) (User, error)
}

const maxBody = 64 * 1024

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

func statusError(op string, code int, data []byte) error {
	if op == "signup" || op == "signup_complete" {
		if code != http.StatusBadRequest {
			return ErrUnavailable
		}
		var wpErr struct {
			Code string `json:"code"`
		}
		if json.Unmarshal(data, &wpErr) == nil && wpErr.Code == "invalid_token" {
			return ErrInvalidToken
		}
		return ErrRegisterFailed
	}

	switch code {
	case http.StatusUnauthorized:
		if op == "login" {
			return ErrInvalidCredentials
		}
	case http.StatusBadRequest:
		if op == "register" {
			return ErrRegisterFailed
		}
	case http.StatusNotFound:
		return ErrNotFound
	}
	return ErrUnavailable
}

func (c *HTTPClient) Login(ctx context.Context, email, password string) (User, error) {
	code, data, err := c.do(ctx, http.MethodPost, "/login", struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}{Email: email, Password: password})
	if err != nil {
		return User{}, err
	}
	if code != http.StatusOK {
		return User{}, statusError("login", code, data)
	}

	var u User
	if err := json.Unmarshal(data, &u); err != nil {
		return User{}, ErrUnavailable
	}
	return u, nil
}

func (c *HTTPClient) Register(ctx context.Context, email, password string) (User, error) {
	code, data, err := c.do(ctx, http.MethodPost, "/register", struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}{Email: email, Password: password})
	if err != nil {
		return User{}, err
	}
	if code != http.StatusOK {
		return User{}, statusError("register", code, data)
	}

	var u User
	if err := json.Unmarshal(data, &u); err != nil {
		return User{}, ErrUnavailable
	}
	return u, nil
}

func (c *HTTPClient) RegisterOAuth(ctx context.Context, email, password string, emailVerified bool) (User, error) {
	code, data, err := c.do(ctx, http.MethodPost, "/register", struct {
		Email         string `json:"email"`
		Password      string `json:"password"`
		EmailVerified bool   `json:"email_verified"`
	}{Email: email, Password: password, EmailVerified: emailVerified})
	if err != nil {
		return User{}, err
	}
	if code != http.StatusOK {
		return User{}, statusError("register", code, data)
	}

	var u User
	if err := json.Unmarshal(data, &u); err != nil {
		return User{}, ErrUnavailable
	}
	return u, nil
}

func (c *HTTPClient) Signup(ctx context.Context, email string) error {
	code, data, err := c.do(ctx, http.MethodPost, "/signup", struct {
		Email string `json:"email"`
	}{Email: email})
	if err != nil {
		return err
	}
	if code != http.StatusOK {
		return statusError("signup", code, data)
	}
	return nil
}

func (c *HTTPClient) CompleteSignup(ctx context.Context, id int, token, password string) (User, error) {
	code, data, err := c.do(ctx, http.MethodPost, "/signup/complete", struct {
		ID       int    `json:"id"`
		Token    string `json:"token"`
		Password string `json:"password"`
	}{ID: id, Token: token, Password: password})
	if err != nil {
		return User{}, err
	}
	if code != http.StatusOK {
		return User{}, statusError("signup_complete", code, data)
	}

	var u User
	if err := json.Unmarshal(data, &u); err != nil {
		return User{}, ErrUnavailable
	}
	return u, nil
}

type lookupResponse struct {
	ID              *int `json:"id"`
	AutoLinkAllowed bool `json:"auto_link_allowed"`
}

func (c *HTTPClient) Lookup(ctx context.Context, email string) (Lookup, error) {
	code, data, err := c.do(ctx, http.MethodPost, "/lookup", struct {
		Email string `json:"email"`
	}{Email: email})
	if err != nil {
		return Lookup{}, err
	}
	if code != http.StatusOK {
		return Lookup{}, statusError("lookup", code, data)
	}

	var lr lookupResponse
	if err := json.Unmarshal(data, &lr); err != nil {
		return Lookup{}, ErrUnavailable
	}

	out := Lookup{AutoLinkAllowed: lr.AutoLinkAllowed}
	if lr.ID != nil {
		out.ID = *lr.ID
		out.Found = true
	}
	return out, nil
}

func (c *HTTPClient) User(ctx context.Context, id int) (User, error) {
	code, data, err := c.do(ctx, http.MethodGet, "/users/"+strconv.Itoa(id), nil)
	if err != nil {
		return User{}, err
	}
	if code != http.StatusOK {
		return User{}, statusError("user", code, data)
	}

	var wire struct {
		DisplayName string `json:"display_name"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return User{}, ErrUnavailable
	}
	return User{ID: id, DisplayName: wire.DisplayName}, nil
}

type Mock struct {
	mu     sync.Mutex
	users  map[string]*mockUser
	byID   map[int]*mockUser
	nextID int
}

type mockUser struct {
	id          int
	email       string
	password    string
	displayName string
	autoLink    bool
	pending     bool
	signupToken string
	signupUsed  bool
}

func NewMock() *Mock {
	return &Mock{
		users:  make(map[string]*mockUser),
		byID:   make(map[int]*mockUser),
		nextID: 1,
	}
}

func (m *Mock) Add(email, password, displayName string, autoLink bool) int {
	m.mu.Lock()
	defer m.mu.Unlock()

	key := strings.ToLower(email)
	if u, ok := m.users[key]; ok {
		u.password = password
		u.displayName = displayName
		u.autoLink = autoLink
		return u.id
	}

	id := m.nextID
	m.nextID++
	u := &mockUser{
		id:          id,
		email:       email,
		password:    password,
		displayName: displayName,
		autoLink:    autoLink,
	}
	m.users[key] = u
	m.byID[id] = u
	return id
}

func passwordEqual(a, b string) bool {
	ha := sha256.Sum256([]byte(a))
	hb := sha256.Sum256([]byte(b))
	return subtle.ConstantTimeCompare(ha[:], hb[:]) == 1
}

func (m *Mock) Login(ctx context.Context, email, password string) (User, error) {
	if err := ctx.Err(); err != nil {
		return User{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	u, ok := m.users[strings.ToLower(email)]
	if !ok || u.pending || !passwordEqual(u.password, password) {
		return User{}, ErrInvalidCredentials
	}
	return User{ID: u.id, DisplayName: u.displayName}, nil
}

func (m *Mock) Register(ctx context.Context, email, password string) (User, error) {
	if err := ctx.Err(); err != nil {
		return User{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	key := strings.ToLower(email)
	if _, ok := m.users[key]; ok {
		return User{}, ErrRegisterFailed
	}

	id := m.nextID
	m.nextID++
	u := &mockUser{
		id:          id,
		email:       email,
		password:    password,
		displayName: localPart(email),
		autoLink:    false,
	}
	m.users[key] = u
	m.byID[id] = u
	return User{ID: id, DisplayName: localPart(email)}, nil
}

func (m *Mock) RegisterOAuth(ctx context.Context, email, password string, emailVerified bool) (User, error) {
	return m.Register(ctx, email, password)
}

func (m *Mock) Signup(ctx context.Context, email string) error {
	if err := ctx.Err(); err != nil {
		return ErrUnavailable
	}

	var raw [20]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return ErrUnavailable
	}
	token := hex.EncodeToString(raw[:])

	m.mu.Lock()
	defer m.mu.Unlock()

	key := strings.ToLower(email)
	u, ok := m.users[key]
	if !ok {
		id := m.nextID
		m.nextID++
		u = &mockUser{
			id:          id,
			email:       email,
			displayName: localPart(email),
			pending:     true,
		}
		m.users[key] = u
		m.byID[id] = u
	}
	u.signupToken = token
	u.signupUsed = false
	return nil
}

func (m *Mock) LastSignupToken(email string) (id int, token string, ok bool) {
	m.mu.Lock()
	defer m.mu.Unlock()

	u, ok := m.users[strings.ToLower(email)]
	if !ok || u.signupToken == "" {
		return 0, "", false
	}
	return u.id, u.signupToken, true
}

func (m *Mock) CompleteSignup(ctx context.Context, id int, token, password string) (User, error) {
	if err := ctx.Err(); err != nil {
		return User{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	u, ok := m.byID[id]
	if !ok || u.signupToken == "" || u.signupUsed || !passwordEqual(u.signupToken, token) {
		return User{}, ErrInvalidToken
	}
	u.password = password
	u.pending = false
	u.signupUsed = true
	return User{ID: u.id, DisplayName: u.displayName}, nil
}

func (m *Mock) Lookup(ctx context.Context, email string) (Lookup, error) {
	if err := ctx.Err(); err != nil {
		return Lookup{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	u, ok := m.users[strings.ToLower(email)]
	if !ok {
		return Lookup{Found: false}, nil
	}
	return Lookup{ID: u.id, Found: true, AutoLinkAllowed: u.autoLink}, nil
}

func (m *Mock) User(ctx context.Context, id int) (User, error) {
	if err := ctx.Err(); err != nil {
		return User{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	u, ok := m.byID[id]
	if !ok {
		return User{}, ErrNotFound
	}
	return User{ID: u.id, DisplayName: u.displayName}, nil
}

var _ Client = (*HTTPClient)(nil)
var _ Client = (*Mock)(nil)

// localPart is the part of an address before "@", like the name WooCommerce gives a new customer.
func localPart(email string) string {
	if i := strings.IndexByte(email, '@'); i > 0 {
		return email[:i]
	}
	return email
}
