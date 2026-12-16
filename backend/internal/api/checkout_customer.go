package api

import (
	"context"
	"net/http"
	"strconv"

	"headless/backend/internal/woo"
)

func (s *Server) WithCheckoutCustomerSecret(secret string) *Server {
	s.checkoutSecret = secret
	return s
}

func (s *Server) checkoutCustomerContext(r *http.Request) context.Context {
	ctx := r.Context()
	if s.checkoutSecret == "" || s.authDeps == nil || s.authDeps.Sessions == nil {
		return ctx
	}
	token := r.Header.Get("Session-Token")
	if len(token) < 1 || len(token) > 128 {
		return ctx
	}
	userID, ok, err := s.authDeps.Sessions.Lookup(ctx, token)
	if err != nil || !ok {
		return ctx
	}
	headers := http.Header{}
	headers.Set("X-REA-Secret", s.checkoutSecret)
	headers.Set("X-REA-Customer", strconv.FormatInt(userID, 10))
	return woo.WithRequestHeaders(ctx, headers)
}
