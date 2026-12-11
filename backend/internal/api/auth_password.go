package api

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/mail"
	"net/netip"
	"strings"
	"time"

	"headless/backend/internal/wpauth"
)

func (s *Server) authPasswordRoutes(mux *http.ServeMux, d AuthDeps) {
	if d.Limiter == nil {
		return
	}
	mux.HandleFunc("/api/auth/login", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		s.authPasswordLogin(w, r, d)
	})
	mux.HandleFunc("/api/auth/register", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		s.authPasswordRegister(w, r, d)
	})
}

func (s *Server) authPasswordLogin(w http.ResponseWriter, r *http.Request, d AuthDeps) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	email := strings.TrimSpace(req.Email)
	password := req.Password
	ip := pwClientIP(r)
	accountKey := "login:acct:" + pwSHA256Hex(strings.ToLower(email))
	ipKey := "login:ip:" + ip
	if d.Limiter.Blocked(ipKey, 20, 15*time.Minute) || d.Limiter.Blocked(accountKey, 8, 15*time.Minute) {
		w.Header().Set("Retry-After", "900")
		writeError(w, http.StatusTooManyRequests, "too many attempts")
		return
	}
	if !pwValidEmail(email) || len(password) < 1 || len(password) > 256 {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	user, err := d.WP.Login(r.Context(), email, password)
	if err != nil {
		switch err {
		case wpauth.ErrInvalidCredentials:
			d.Limiter.Record(ipKey, 15*time.Minute)
			d.Limiter.Record(accountKey, 15*time.Minute)
			writeError(w, http.StatusUnauthorized, "invalid credentials")
		case wpauth.ErrUnavailable:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/login", "step", "login", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		default:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/login", "step", "login", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		}
		return
	}
	if d.Linker != nil {
		if err := d.Linker.ProveOwnership(r.Context(), int64(user.ID)); err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/login", "step", "link", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
			return
		}
	}
	d.Limiter.Reset(accountKey)
	token, err := d.Sessions.Create(r.Context(), int64(user.ID))
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/login", "step", "session_create", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	body, err := json.Marshal(map[string]string{"token": token, "redirect": "/"})
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/login", "step", "encode", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, body)
}

func (s *Server) authPasswordRegister(w http.ResponseWriter, r *http.Request, d AuthDeps) {
	ip := pwClientIP(r)
	ipKey := "register:ip:" + ip
	if d.Limiter.Blocked(ipKey, 5, time.Hour) {
		w.Header().Set("Retry-After", "3600")
		writeError(w, http.StatusTooManyRequests, "too many attempts")
		return
	}
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	email := strings.TrimSpace(req.Email)
	password := req.Password
	if !pwValidEmail(email) || len(password) < 8 || len(password) > 256 {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	d.Limiter.Record(ipKey, time.Hour)
	user, err := d.WP.Register(r.Context(), email, password)
	if err != nil {
		switch err {
		case wpauth.ErrRegisterFailed:
			writeError(w, http.StatusBadRequest, "register failed")
		case wpauth.ErrUnavailable:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register", "step", "register", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		default:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register", "step", "register", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		}
		return
	}
	token, err := d.Sessions.Create(r.Context(), int64(user.ID))
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register", "step", "session_create", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	body, err := json.Marshal(map[string]string{"token": token, "redirect": "/"})
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register", "step", "encode", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, body)
}

func pwClientIP(r *http.Request) string {
	raw := r.Header.Get("X-Client-IP")
	if raw == "" {
		return "unknown"
	}
	addr, err := netip.ParseAddr(raw)
	if err != nil {
		return "unknown"
	}
	return addr.String()
}

func pwValidEmail(email string) bool {
	if len(email) == 0 || len(email) > 254 {
		return false
	}
	addr, err := mail.ParseAddress(email)
	if err != nil {
		return false
	}
	if addr.Name != "" {
		return false
	}
	if addr.Address != email {
		return false
	}
	return true
}

func pwSHA256Hex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}
