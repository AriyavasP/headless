package api

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

const (
	couponRateWindow = 15 * time.Minute
	couponIPLimit    = 60
	couponCartLimit  = 15
	couponRetryAfter = "900"
)

func (s *Server) couponAllowed(w http.ResponseWriter, r *http.Request) bool {
	var ipKey, cartKey string
	if ip := pwClientIP(r); ip != "unknown" {
		ipKey = "coupon:ip:" + ip
	}
	if token := r.Header.Get("Cart-Token"); token != "" {
		cartKey = "coupon:cart:" + couponSHA256(couponCartIdentity(token))
	}
	if (ipKey != "" && s.couponLimiter.Blocked(ipKey, couponIPLimit, couponRateWindow)) ||
		(cartKey != "" && s.couponLimiter.Blocked(cartKey, couponCartLimit, couponRateWindow)) {
		w.Header().Set("Retry-After", couponRetryAfter)
		writeError(w, http.StatusTooManyRequests, "rate_limited")
		return false
	}
	if ipKey != "" {
		s.couponLimiter.Record(ipKey, couponRateWindow)
	}
	if cartKey != "" {
		s.couponLimiter.Record(cartKey, couponRateWindow)
	}
	return true
}

func couponCartIdentity(token string) string {
	parts := strings.Split(token, ".")
	if len(parts) >= 2 {
		if payload, err := base64.RawURLEncoding.DecodeString(parts[1]); err == nil {
			var claims struct {
				UserID json.RawMessage `json:"user_id"`
			}
			if json.Unmarshal(payload, &claims) == nil {
				if uid := strings.TrimSpace(string(claims.UserID)); uid != "" && uid != "null" {
					return uid
				}
			}
		}
	}
	return token
}

func couponSHA256(v string) string {
	sum := sha256.Sum256([]byte(v))
	return hex.EncodeToString(sum[:])
}
