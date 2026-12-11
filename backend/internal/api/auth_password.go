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
	mux.HandleFunc("/api/auth/register/complete", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		s.authPasswordRegisterComplete(w, r, d)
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
		Email string `json:"email"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	email := strings.TrimSpace(req.Email)
	if !pwValidEmail(email) {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	accountKey := "register:acct:" + pwSHA256Hex(strings.ToLower(email))
	if d.Limiter.Blocked(accountKey, 3, time.Hour) {
		pwWriteSignupSent(w)
		return
	}
	d.Limiter.Record(ipKey, time.Hour)
	d.Limiter.Record(accountKey, time.Hour)
	if err := d.WP.Signup(r.Context(), email); err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register", "step", "signup", "err", err)
		writeError(w, http.StatusBadGateway, "upstream error")
		return
	}
	pwWriteSignupSent(w)
}

func (s *Server) authPasswordRegisterComplete(w http.ResponseWriter, r *http.Request, d AuthDeps) {
	ip := pwClientIP(r)
	ipKey := "register-complete:ip:" + ip
	if d.Limiter.Blocked(ipKey, 20, time.Hour) {
		w.Header().Set("Retry-After", "3600")
		writeError(w, http.StatusTooManyRequests, "too many attempts")
		return
	}
	var req struct {
		ID       int    `json:"id"`
		Token    string `json:"token"`
		Password string `json:"password"`
	}
	if !cartDecodeJSON(w, r, &req) {
		return
	}
	if req.ID <= 0 || !pwValidSignupToken(req.Token) || len(req.Password) < 8 || len(req.Password) > 256 {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	d.Limiter.Record(ipKey, time.Hour)
	user, err := d.WP.CompleteSignup(r.Context(), req.ID, req.Token, req.Password)
	if err != nil {
		switch err {
		case wpauth.ErrInvalidToken:
			writeError(w, http.StatusBadRequest, "invalid token")
		case wpauth.ErrRegisterFailed:
			writeError(w, http.StatusBadRequest, "invalid request")
		case wpauth.ErrUnavailable:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register/complete", "step", "signup_complete", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		default:
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register/complete", "step", "signup_complete", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
		}
		return
	}
	token, err := d.Sessions.Create(r.Context(), int64(user.ID))
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register/complete", "step", "session_create", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	body, err := json.Marshal(map[string]string{"token": token, "redirect": "/"})
	if err != nil {
		s.authLogger().Warn("auth upstream failure", "route", "/api/auth/register/complete", "step", "encode", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, body)
}

func pwWriteSignupSent(w http.ResponseWriter) {
	body, _ := json.Marshal(map[string]string{"status": "sent"})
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

func pwValidSignupToken(token string) bool {
	if len(token) != 40 {
		return false
	}
	for i := 0; i < len(token); i++ {
		c := token[i]
		if (c < '0' || c > '9') && (c < 'a' || c > 'f') {
			return false
		}
	}
	return true
}

func pwSHA256Hex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}
