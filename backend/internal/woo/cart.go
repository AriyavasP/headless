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

func (c *CartClient) Do(ctx context.Context, method, path, token string, body []byte) (CartResponse, error) {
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
