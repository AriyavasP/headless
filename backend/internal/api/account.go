package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	"headless/backend/internal/account"
)

// WithAccount enables the authenticated account routes.
func (s *Server) WithAccount(c account.Client) *Server {
	s.account = c
	return s
}

func (s *Server) accountRoutes(mux *http.ServeMux) {
	if s.authDeps == nil || s.authDeps.Sessions == nil {
		return
	}
	if s.account == nil {
		return
	}
	client := s.account

	mux.HandleFunc("GET /api/account/orders", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		page := intParam(r.URL.Query().Get("page"), 1, 1, 10000)
		perPage := intParam(r.URL.Query().Get("per_page"), 10, 1, 100)
		list, err := client.Orders(r.Context(), uid, page, perPage)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, list)
	})

	mux.HandleFunc("GET /api/account/orders/{id}", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
		if err != nil || id <= 0 {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		detail, err := client.Order(r.Context(), uid, id)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, detail)
	})

	mux.HandleFunc("GET /api/account/addresses", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		addrs, err := client.Addresses(r.Context(), uid)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, addrs)
	})

	mux.HandleFunc("PUT /api/account/addresses/{kind}", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		kind := r.PathValue("kind")
		if kind != "billing" && kind != "shipping" {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
		var addr account.Address
		if err := json.NewDecoder(r.Body).Decode(&addr); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		addrs, err := client.SaveAddress(r.Context(), uid, kind, addr)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, addrs)
	})

	mux.HandleFunc("GET /api/account/profile", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		p, err := client.Profile(r.Context(), uid)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, p)
	})

	mux.HandleFunc("PUT /api/account/profile", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
		var in account.ProfileUpdate
		if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if in.BirthDate != nil && *in.BirthDate != "" && !validBirthDate(*in.BirthDate) {
			writeAccountError(w, account.InvalidError{Field: "birth_date"})
			return
		}
		p, err := client.SaveProfile(r.Context(), uid, in)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		s.refreshMe(r.Context(), uid, p.DisplayName)
		writeJSON(w, http.StatusOK, p)
	})

	mux.HandleFunc("GET /api/account/coupons", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		coupons, err := client.Coupons(r.Context(), uid)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, coupons)
	})

	mux.HandleFunc("POST /api/account/coupons/claim", func(w http.ResponseWriter, r *http.Request) {
		uid, ok := s.accountUser(w, r)
		if !ok {
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 1024)
		var in struct {
			Type string `json:"type"`
		}
		dec := json.NewDecoder(r.Body)
		dec.DisallowUnknownFields()
		if err := dec.Decode(&in); err != nil || (in.Type != "newuser" && in.Type != "birthday") {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		coupons, err := client.ClaimCoupon(r.Context(), uid, in.Type)
		if err != nil {
			writeAccountError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, coupons)
	})
}

func (s *Server) accountUser(w http.ResponseWriter, r *http.Request) (int64, bool) {
	token := r.Header.Get("Session-Token")
	if token == "" || len(token) > 128 {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return 0, false
	}
	uid, ok, err := s.authDeps.Sessions.Lookup(r.Context(), token)
	if err != nil || !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return 0, false
	}
	return uid, true
}

func validBirthDate(s string) bool {
	d, err := time.Parse("2006-01-02", s)
	if err != nil || d.Year() < 1900 {
		return false
	}
	now := time.Now()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	return !d.After(today)
}

func writeAccountError(w http.ResponseWriter, err error) {
	var inv account.InvalidError
	switch {
	case err == account.ErrNotFound:
		writeError(w, http.StatusNotFound, "not_found")
	case errors.As(err, &inv):
		writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": "invalid", "field": inv.Field})
	case errors.Is(err, account.ErrWrongPassword):
		writeError(w, http.StatusForbidden, "wrong_password")
	case errors.Is(err, account.ErrEmailTaken):
		writeError(w, http.StatusConflict, "email_taken")
	default:
		writeError(w, http.StatusBadGateway, "upstream failure")
	}
}
