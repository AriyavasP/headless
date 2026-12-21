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

func (s *Server) checkoutCustomerHeaders(r *http.Request) http.Header {
	if s.checkoutSecret == "" || s.authDeps == nil || s.authDeps.Sessions == nil {
		return nil
	}
	token := r.Header.Get("Session-Token")
	if len(token) < 1 || len(token) > 128 {
		return nil
	}
	userID, ok, err := s.authDeps.Sessions.Lookup(r.Context(), token)
	if err != nil || !ok {
		return nil
	}
	headers := http.Header{}
	headers.Set("X-REA-Secret", s.checkoutSecret)
	headers.Set("X-REA-Customer", strconv.FormatInt(userID, 10))
	return headers
}

func (s *Server) checkoutCustomerContext(r *http.Request) context.Context {
	headers := s.checkoutCustomerHeaders(r)
	if len(headers) == 0 {
		return r.Context()
	}
	return woo.WithRequestHeaders(r.Context(), headers)
}

func (s *Server) checkoutCustomerContextWithMarketing(r *http.Request, optIn bool) context.Context {
	headers := s.checkoutCustomerHeaders(r)
	if headers == nil {
		headers = http.Header{}
	}
	if optIn {
		headers.Set("X-REA-Marketing-Opt-In", "yes")
	} else {
		headers.Set("X-REA-Marketing-Opt-In", "no")
	}
	return woo.WithRequestHeaders(r.Context(), headers)
}
