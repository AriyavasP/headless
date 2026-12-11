package wpauth

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestHTTPClientStatusMapping(t *testing.T) {
	tests := []struct {
		name    string
		op      string
		status  int
		body    string
		wantErr error
	}{
		{"login 401", "login", http.StatusUnauthorized, `{}`, ErrInvalidCredentials},
		{"login 400", "login", http.StatusBadRequest, `{}`, ErrUnavailable},
		{"login 404", "login", http.StatusNotFound, `{}`, ErrNotFound},
		{"login 403", "login", http.StatusForbidden, `{}`, ErrUnavailable},
		{"login 500", "login", http.StatusInternalServerError, `{}`, ErrUnavailable},
		{"login malformed", "login", http.StatusOK, `{`, ErrUnavailable},
		{"login oversized", "login", http.StatusOK, strings.Repeat("a", 64*1024+100), ErrUnavailable},

		{"register 400", "register", http.StatusBadRequest, `{}`, ErrRegisterFailed},
		{"register 401", "register", http.StatusUnauthorized, `{}`, ErrUnavailable},
		{"register 404", "register", http.StatusNotFound, `{}`, ErrNotFound},
		{"register 403", "register", http.StatusForbidden, `{}`, ErrUnavailable},
		{"register 500", "register", http.StatusInternalServerError, `{}`, ErrUnavailable},
		{"register malformed", "register", http.StatusOK, `{`, ErrUnavailable},

		{"lookup 404", "lookup", http.StatusNotFound, `{}`, ErrNotFound},
		{"lookup 500", "lookup", http.StatusInternalServerError, `{}`, ErrUnavailable},

		{"user 404", "user", http.StatusNotFound, `{}`, ErrNotFound},
		{"user 500", "user", http.StatusInternalServerError, `{}`, ErrUnavailable},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tt.status)
				io.WriteString(w, tt.body)
			}))
			defer ts.Close()

			c := NewHTTPClient(ts.URL, "sekret", time.Second, nil)

			var err error
			switch tt.op {
			case "login":
				_, err = c.Login(context.Background(), "alice@example.com", "hunter2")
			case "register":
				_, err = c.Register(context.Background(), "alice@example.com", "hunter2")
			case "lookup":
				_, err = c.Lookup(context.Background(), "alice@example.com")
			case "user":
				_, err = c.User(context.Background(), 42)
			}

			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("got error %v, want %v", err, tt.wantErr)
			}
			if err != nil {
				if strings.Contains(err.Error(), "alice@example.com") || strings.Contains(err.Error(), "hunter2") {
					t.Fatalf("error leaks credentials: %v", err)
				}
			}
		})
	}
}

func TestHTTPClientSuccessParsing(t *testing.T) {
	tests := []struct {
		name  string
		body  string
		check func(t *testing.T, c *HTTPClient)
	}{
		{
			name: "login",
			body: `{"id":7,"display_name":"Alice"}`,
			check: func(t *testing.T, c *HTTPClient) {
				u, err := c.Login(context.Background(), "a@b.c", "pw")
				if err != nil {
					t.Fatal(err)
				}
				if u.ID != 7 || u.DisplayName != "Alice" {
					t.Fatalf("got %+v", u)
				}
			},
		},
		{
			name: "register",
			body: `{"id":8,"display_name":"Bob"}`,
			check: func(t *testing.T, c *HTTPClient) {
				u, err := c.Register(context.Background(), "a@b.c", "pw")
				if err != nil {
					t.Fatal(err)
				}
				if u.ID != 8 || u.DisplayName != "Bob" {
					t.Fatalf("got %+v", u)
				}
			},
		},
		{
			name: "lookup",
			body: `{"id":9,"auto_link_allowed":true}`,
			check: func(t *testing.T, c *HTTPClient) {
				l, err := c.Lookup(context.Background(), "a@b.c")
				if err != nil {
					t.Fatal(err)
				}
				if l.ID != 9 || !l.Found || !l.AutoLinkAllowed {
					t.Fatalf("got %+v", l)
				}
			},
		},
		{
			name: "lookup null id",
			body: `{"id":null,"auto_link_allowed":true}`,
			check: func(t *testing.T, c *HTTPClient) {
				l, err := c.Lookup(context.Background(), "a@b.c")
				if err != nil {
					t.Fatal(err)
				}
				if l.ID != 0 || l.Found || !l.AutoLinkAllowed {
					t.Fatalf("got %+v", l)
				}
			},
		},
		{
			name: "user",
			body: `{"display_name":"Carol"}`,
			check: func(t *testing.T, c *HTTPClient) {
				u, err := c.User(context.Background(), 42)
				if err != nil {
					t.Fatal(err)
				}
				if u.ID != 42 || u.DisplayName != "Carol" {
					t.Fatalf("got %+v", u)
				}
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				io.WriteString(w, tt.body)
			}))
			defer ts.Close()

			c := NewHTTPClient(ts.URL, "sekret", time.Second, nil)
			tt.check(t, c)
		})
	}
}

func TestHTTPClientRegisterOAuthSendsEmailVerified(t *testing.T) {
	tests := []struct {
		name          string
		emailVerified bool
	}{
		{name: "true", emailVerified: true},
		{name: "false", emailVerified: false},
	}

	for _, tt := range tests {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			type request struct {
				Email         string `json:"email"`
				Password      string `json:"password"`
				EmailVerified *bool  `json:"email_verified"`
			}

			received := make(chan request, 1)
			ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				var body request
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
					t.Errorf("decode request body: %v", err)
				}
				received <- body
				io.WriteString(w, `{"id":8,"display_name":"Bob"}`)
			}))
			defer ts.Close()

			c := NewHTTPClient(ts.URL, "sekret", time.Second, nil)
			u, err := c.RegisterOAuth(context.Background(), "a@b.c", "pw", tt.emailVerified)
			if err != nil {
				t.Fatal(err)
			}
			if u.ID != 8 || u.DisplayName != "Bob" {
				t.Fatalf("got %+v", u)
			}

			body := <-received
			if body.Email != "a@b.c" || body.Password != "pw" {
				t.Fatalf("request body = %+v", body)
			}
			if body.EmailVerified == nil {
				t.Fatal("email_verified missing from request body")
			}
			if *body.EmailVerified != tt.emailVerified {
				t.Fatalf("email_verified = %v, want %v", *body.EmailVerified, tt.emailVerified)
			}
		})
	}
}

func TestHTTPClientSecretHeader(t *testing.T) {
	var got string
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r.Header.Get("X-REA-Secret")
		io.WriteString(w, `{"id":1,"display_name":"A"}`)
	}))
	defer ts.Close()

	c := NewHTTPClient(ts.URL, "topsecret", time.Second, nil)
	_, err := c.Login(context.Background(), "a@b.c", "pw")
	if err != nil {
		t.Fatal(err)
	}
	if got != "topsecret" {
		t.Fatalf("secret header = %q", got)
	}
}

func TestHTTPClientEmptySecretMakesNoRequest(t *testing.T) {
	var hits int32
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&hits, 1)
	}))
	defer ts.Close()

	c := NewHTTPClient(ts.URL, "", time.Second, nil)
	_, err := c.Login(context.Background(), "a@b.c", "pw")
	if !errors.Is(err, ErrUnavailable) {
		t.Fatalf("got %v", err)
	}
	if atomic.LoadInt32(&hits) != 0 {
		t.Fatal("request was made")
	}

	c = NewHTTPClient("", "sekret", time.Second, nil)
	_, err = c.Login(context.Background(), "a@b.c", "pw")
	if !errors.Is(err, ErrUnavailable) {
		t.Fatalf("got %v", err)
	}
	if atomic.LoadInt32(&hits) != 0 {
		t.Fatal("request was made")
	}
}

func TestHTTPClientDoesNotFollowRedirects(t *testing.T) {
	var targetHits int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&targetHits, 1)
	}))
	defer target.Close()

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, target.URL, http.StatusFound)
	}))
	defer ts.Close()

	c := NewHTTPClient(ts.URL, "sekret", time.Second, nil)
	_, err := c.Login(context.Background(), "a@b.c", "pw")
	if !errors.Is(err, ErrUnavailable) {
		t.Fatalf("got %v", err)
	}
	if atomic.LoadInt32(&targetHits) != 0 {
		t.Fatal("followed redirect")
	}
}

func TestMock(t *testing.T) {
	m := NewMock()
	id := m.Add("Alice@Example.com", "secret", "Alice", true)
	if id == 0 {
		t.Fatal("expected nonzero id")
	}

	u, err := m.Login(context.Background(), "alice@example.com", "secret")
	if err != nil {
		t.Fatal(err)
	}
	if u.ID != id || u.DisplayName != "Alice" {
		t.Fatalf("got %+v", u)
	}

	_, err = m.Login(context.Background(), "alice@example.com", "wrong")
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("got %v", err)
	}

	_, err = m.Register(context.Background(), "ALICE@example.com", "other")
	if !errors.Is(err, ErrRegisterFailed) {
		t.Fatalf("got %v", err)
	}

	u2, err := m.Register(context.Background(), "bob@example.com", "pw")
	if err != nil {
		t.Fatal(err)
	}
	if u2.ID == 0 {
		t.Fatal("expected id")
	}

	u3, err := m.Login(context.Background(), "BOB@example.com", "pw")
	if err != nil {
		t.Fatal(err)
	}
	if u3.ID != u2.ID {
		t.Fatalf("got %+v", u3)
	}

	l, err := m.Lookup(context.Background(), "alice@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if l.ID != id || !l.Found || !l.AutoLinkAllowed {
		t.Fatalf("got %+v", l)
	}

	l, err = m.Lookup(context.Background(), "nobody@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if l.Found {
		t.Fatalf("got %+v", l)
	}

	u4, err := m.User(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	if u4.DisplayName != "Alice" {
		t.Fatalf("got %+v", u4)
	}

	_, err = m.User(context.Background(), 99999)
	if !errors.Is(err, ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}
