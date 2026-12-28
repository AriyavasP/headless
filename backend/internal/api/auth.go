package api

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"headless/backend/internal/cache"
	"headless/backend/internal/ratelimit"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/linker"
	"headless/backend/internal/session"
	"headless/backend/internal/wpauth"
)

type AuthDeps struct {
	Sessions     session.Store
	WP           wpauth.Client
	MeCache      cache.Store
	Providers    *authprov.Registry
	States       *session.States
	Linker       *linker.Linker
	Pending      *linker.Pending
	Limiter      *ratelimit.Limiter
	RedirectBase string
}

func (s *Server) WithAuth(d AuthDeps) *Server {
	s.authDeps = &d
	return s
}

func (s *Server) authLogger() *slog.Logger {
	if s.log != nil {
		return s.log
	}
	return slog.Default()
}

func (s *Server) authRoutes(mux *http.ServeMux) {
	if s.authDeps == nil {
		return
	}
	d := *s.authDeps
	if d.Sessions == nil || d.WP == nil || d.Providers == nil || d.States == nil || d.Linker == nil {
		return
	}

	s.authPasswordRoutes(mux, d)

	mux.HandleFunc("/api/auth/providers", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodGet {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		names := d.Providers.Names()
		b, _ := json.Marshal(map[string]any{"providers": names})
		writeJSON(w, http.StatusOK, b)
	})

	mux.HandleFunc("/api/auth/oauth/start", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		var req struct {
			Provider string `json:"provider"`
			Redirect string `json:"redirect"`
		}
		if !cartDecodeJSON(w, r, &req) {
			return
		}
		p, ok := d.Providers.Get(req.Provider)
		if !ok {
			writeError(w, http.StatusNotFound, "unknown provider")
			return
		}
		verifier, challenge, err := session.PKCE()
		if err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/start", "step", "pkce", "err", err)
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		nonce, err := randomHex(32)
		if err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/start", "step", "nonce", "err", err)
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		state, err := d.States.New(session.Flow{
			Provider: req.Provider,
			Verifier: verifier,
			Nonce:    nonce,
			Redirect: session.SafeRedirect(req.Redirect),
		})
		if err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/start", "step", "state", "err", err)
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		redirectURI := redirectURI(d.RedirectBase)
		url := p.AuthURL(state, challenge, nonce, redirectURI)
		b, _ := json.Marshal(map[string]string{"url": url, "state": state})
		writeJSON(w, http.StatusOK, b)
	})

	mux.HandleFunc("/api/auth/oauth/callback", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		var req struct {
			State string `json:"state"`
			Code  string `json:"code"`
			Error string `json:"error"`
		}
		if !cartDecodeJSON(w, r, &req) {
			return
		}
		if req.Error != "" {
			writeError(w, http.StatusBadRequest, "login cancelled")
			return
		}
		flow, ok := d.States.Consume(req.State)
		if !ok {
			writeError(w, http.StatusBadRequest, "invalid state")
			return
		}
		p, ok := d.Providers.Get(flow.Provider)
		if !ok {
			writeError(w, http.StatusBadRequest, "invalid state")
			return
		}
		redirectURI := redirectURI(d.RedirectBase)
		id, err := p.Exchange(r.Context(), req.Code, flow.Verifier, flow.Nonce, redirectURI)
		if err != nil {
			if errors.Is(err, authprov.ErrExchange) {
				writeError(w, http.StatusBadRequest, "login failed")
			} else {
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "exchange", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		uid, err := d.Linker.Resolve(r.Context(), flow.Provider, id)
		if err != nil {
			switch {
			case errors.Is(err, linker.ErrNeedsPassword):
				if d.Pending != nil {
					token, perr := d.Pending.Put(flow.Provider, id)
					if perr != nil {
						s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "pending", "err", perr)
						writeError(w, http.StatusInternalServerError, "internal error")
						return
					}
					b, _ := json.Marshal(map[string]string{"error": "password required", "pending": token})
					writeJSON(w, http.StatusConflict, b)
				} else {
					writeError(w, http.StatusConflict, "password required")
				}
			case errors.Is(err, linker.ErrNoEmail), errors.Is(err, linker.ErrUnverifiedEmail):
				writeError(w, http.StatusUnprocessableEntity, "email required")
			case errors.Is(err, linker.ErrUnavailable):
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "resolve", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			default:
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "resolve", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		if _, err := d.WP.User(r.Context(), int(uid)); err != nil {
			if errors.Is(err, wpauth.ErrNotFound) {
				writeError(w, http.StatusBadRequest, "login failed")
			} else {
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "wp_user", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		token, err := d.Sessions.Create(r.Context(), uid)
		if err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/callback", "step", "session_create", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
			return
		}
		b, _ := json.Marshal(map[string]string{"token": token, "redirect": flow.Redirect})
		writeJSON(w, http.StatusOK, b)
	})

	mux.HandleFunc("/api/auth/oauth/link", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if d.Pending == nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		var req struct {
			Pending  string `json:"pending"`
			Password string `json:"password"`
		}
		if !cartDecodeJSON(w, r, &req) {
			return
		}
		if len(req.Password) > 256 {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		provider, id, ok := d.Pending.Take(req.Pending)
		if !ok {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		// Guessing a customer's password through this path must cost the same as guessing it
		// at the login form, so it shares the per-account and per-IP counters.
		var ipKey, accountKey string
		if d.Limiter != nil {
			ipKey = "login:ip:" + pwClientIP(r)
			accountKey = "login:acct:" + pwSHA256Hex(strings.ToLower(strings.TrimSpace(id.Email)))
			if d.Limiter.Blocked(ipKey, 20, 15*time.Minute) || d.Limiter.Blocked(accountKey, 8, 15*time.Minute) {
				w.Header().Set("Retry-After", "900")
				writeError(w, http.StatusTooManyRequests, "too many attempts")
				return
			}
		}
		uid, err := d.Linker.LinkWithPassword(r.Context(), provider, id, req.Password)
		if err != nil {
			switch {
			case errors.Is(err, linker.ErrBadPassword):
				if d.Limiter != nil {
					d.Limiter.Record(ipKey, 15*time.Minute)
					d.Limiter.Record(accountKey, 15*time.Minute)
				}
				writeError(w, http.StatusUnauthorized, "invalid credentials")
			case errors.Is(err, linker.ErrUnavailable):
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/link", "step", "link", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			case errors.Is(err, linker.ErrNoEmail):
				writeError(w, http.StatusUnprocessableEntity, "email required")
			default:
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/link", "step", "link", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		if _, err := d.WP.User(r.Context(), int(uid)); err != nil {
			if errors.Is(err, wpauth.ErrNotFound) {
				writeError(w, http.StatusBadRequest, "login failed")
			} else {
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/link", "step", "wp_user", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		token, err := d.Sessions.Create(r.Context(), uid)
		if err != nil {
			s.authLogger().Warn("auth upstream failure", "route", "/api/auth/oauth/link", "step", "session_create", "err", err)
			writeError(w, http.StatusBadGateway, "upstream error")
			return
		}
		b, _ := json.Marshal(map[string]string{"token": token, "redirect": "/"})
		writeJSON(w, http.StatusOK, b)
	})

	mux.HandleFunc("/api/auth/me", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodGet {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		token := r.Header.Get("Session-Token")
		if token == "" || len(token) > 128 {
			writeError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		uid, ok, err := d.Sessions.Lookup(r.Context(), token)
		if err != nil || !ok {
			writeError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		if cached, ok := s.readMeCache(r.Context(), uid); ok {
			b, _ := json.Marshal(map[string]any{"id": cached.ID, "display_name": cached.DisplayName})
			writeJSON(w, http.StatusOK, b)
			return
		}
		user, err := d.WP.User(r.Context(), int(uid))
		if err != nil {
			if errors.Is(err, wpauth.ErrNotFound) {
				writeError(w, http.StatusUnauthorized, "unauthorized")
			} else {
				s.authLogger().Warn("auth upstream failure", "route", "/api/auth/me", "step", "wp_user", "err", err)
				writeError(w, http.StatusBadGateway, "upstream error")
			}
			return
		}
		s.writeMeCache(r.Context(), uid, user.DisplayName)
		b, _ := json.Marshal(map[string]any{"id": user.ID, "display_name": user.DisplayName})
		writeJSON(w, http.StatusOK, b)
	})

	mux.HandleFunc("/api/auth/logout", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if r.Method != http.MethodPost {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		token := r.Header.Get("Session-Token")
		if token != "" && len(token) <= 128 {
			_ = d.Sessions.Delete(r.Context(), token)
		}
		w.WriteHeader(http.StatusNoContent)
	})
}

func noStore(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store")
}

func redirectURI(base string) string {
	return strings.TrimRight(base, "/") + "/auth/callback/"
}

func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
