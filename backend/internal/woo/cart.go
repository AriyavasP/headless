package woo

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"

	"headless/backend/internal/config"
)

const maxCartResponseBytes = 2 << 20

type CartClient struct {
	base string
	hc   *http.Client
}

type CartResponse struct {
	Status int
	Body   []byte
	Token  string
}

func NewCartClient(cfg config.Config, rt http.RoundTripper) *CartClient {
	return &CartClient{
		base: cfg.WooBaseURL,
		hc: &http.Client{
			Timeout:   cfg.Timeout,
			Transport: rt,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}
}

type requestHeadersKey struct{}

func WithRequestHeaders(ctx context.Context, h http.Header) context.Context {
	return context.WithValue(ctx, requestHeadersKey{}, h)
}

// Do sends one cart request. WooCommerce refuses a write that carries neither a nonce nor a
// Cart-Token (401), so a write without a token first asks for an empty cart to get one.
func (c *CartClient) Do(ctx context.Context, method, path, token string, body []byte) (CartResponse, error) {
	if token == "" && method != http.MethodGet {
		first, err := c.do(ctx, http.MethodGet, "/cart", "", nil)
		if err != nil {
			return CartResponse{}, err
		}
		if first.Status != http.StatusOK || first.Token == "" {
			return first, nil
		}
		token = first.Token
	}
	return c.do(ctx, method, path, token, body)
}

func (c *CartClient) do(ctx context.Context, method, path, token string, body []byte) (CartResponse, error) {
	var rdr io.Reader
	if body != nil {
		rdr = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+StoreAPI+path, rdr)
	if err != nil {
		return CartResponse{}, err
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Cart-Token", token)
	}
	if h, ok := ctx.Value(requestHeadersKey{}).(http.Header); ok {
		for k, vals := range h {
			for _, v := range vals {
				req.Header.Add(k, v)
			}
		}
	}

	resp, err := c.hc.Do(req)
	if err != nil {
		return CartResponse{}, fmt.Errorf("cart upstream: %w", err)
	}
	defer resp.Body.Close()

	b, err := io.ReadAll(io.LimitReader(resp.Body, maxCartResponseBytes+1))
	if err != nil {
		return CartResponse{}, fmt.Errorf("cart upstream: %w", err)
	}
	if len(b) > maxCartResponseBytes {
		return CartResponse{}, fmt.Errorf("cart upstream: response too large")
	}
	return CartResponse{
		Status: resp.StatusCode,
		Body:   b,
		Token:  resp.Header.Get("Cart-Token"),
	}, nil
}
