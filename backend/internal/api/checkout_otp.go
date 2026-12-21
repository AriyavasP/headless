package api

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sync"
	"time"

	"headless/backend/internal/otp"
	"headless/backend/internal/ratelimit"
)

const (
	guestOTPMaxBody      = 2 << 10
	guestOTPChallengeTTL = 10 * time.Minute
	guestOTPProofTTL     = 30 * 24 * time.Hour
	guestOTPWindow       = 10 * time.Minute
	guestOTPDay          = 24 * time.Hour
)

type GuestOTPDeps struct {
	Provider otp.Provider
	Secret   []byte
	Limiter  *ratelimit.Limiter
	Now      func() time.Time
}

type guestOTPState struct {
	provider otp.Provider
	signer   *otp.Signer
	limiter  *ratelimit.Limiter
	mu       sync.Mutex
}

func (s *Server) WithGuestOTP(d GuestOTPDeps) *Server {
	secret := d.Secret
	if len(secret) == 0 {
		secret = make([]byte, 32)
		if _, err := rand.Read(secret); err != nil {
			panic("generate guest OTP secret: " + err.Error())
		}
	} else {
		mac := hmac.New(sha256.New, secret)
		mac.Write([]byte("rea-guest-otp-v1"))
		secret = mac.Sum(nil)
	}
	now := d.Now
	if now == nil {
		now = time.Now
	}
	limiter := d.Limiter
	if limiter == nil {
		limiter = ratelimit.New(now, 50000)
	}
	s.guestOTP = &guestOTPState{
		provider: d.Provider,
		signer:   otp.NewSigner(secret, now),
		limiter:  limiter,
	}
	return s
}

func guestOTPStateFor(s *Server) (*guestOTPState, bool) {
	if s.guestOTP == nil {
		return nil, false
	}
	return s.guestOTP, true
}

func (s *Server) registerGuestOTPRoutes(mux *http.ServeMux) {
	if _, ok := guestOTPStateFor(s); !ok {
		return
	}
	mux.HandleFunc("POST /api/checkout/otp/request", s.checkoutOTPRequest)
	mux.HandleFunc("POST /api/checkout/otp/verify", s.checkoutOTPVerify)
	mux.HandleFunc("POST /api/checkout/otp/status", s.checkoutOTPStatus)
}

type guestOTPPhoneBody struct {
	Phone string `json:"phone"`
}

type guestOTPVerifyBody struct {
	Challenge string `json:"challenge"`
	PIN       string `json:"pin"`
}

func guestOTPDecodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, guestOTPMaxBody)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return false
	}
	var extra json.RawMessage
	if err := dec.Decode(&extra); err != io.EOF {
		writeError(w, http.StatusBadRequest, "invalid request")
		return false
	}
	return true
}

func (s *Server) checkoutOTPRequest(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var req guestOTPPhoneBody
	if !guestOTPDecodeJSON(w, r, &req) {
		return
	}
	phone, ok := otp.NormalizeMobile(req.Phone)
	if !ok {
		writeError(w, http.StatusBadRequest, "invalid_phone")
		return
	}
	st, ok := guestOTPStateFor(s)
	if !ok {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	ip := pwClientIP(r)
	phone10Key := "otp:req:phone10:" + phone
	phone24Key := "otp:req:phone24:" + phone
	ipKey := "otp:req:ip24:" + ip
	ipLimit := 20
	if ip == "unknown" {
		ipLimit = 200
	}
	st.mu.Lock()
	blocked := st.limiter.Blocked(phone10Key, 3, guestOTPWindow) ||
		st.limiter.Blocked(phone24Key, 5, guestOTPDay) ||
		st.limiter.Blocked(ipKey, ipLimit, guestOTPDay)
	if !blocked {
		st.limiter.Record(phone10Key, guestOTPWindow)
		st.limiter.Record(phone24Key, guestOTPDay)
		st.limiter.Record(ipKey, guestOTPDay)
	}
	st.mu.Unlock()
	if blocked {
		writeError(w, http.StatusTooManyRequests, "rate_limited")
		return
	}
	if st.provider == nil {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	token, ref, err := st.provider.Request(r.Context(), phone)
	if err != nil || token == "" {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	challenge := st.signer.Seal("challenge", phone, token, guestOTPChallengeTTL)
	writeJSON(w, http.StatusOK, map[string]string{"challenge": challenge, "ref": ref})
}

func (s *Server) checkoutOTPVerify(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var req guestOTPVerifyBody
	if !guestOTPDecodeJSON(w, r, &req) {
		return
	}
	if !guestOTPValidPIN(req.PIN) {
		writeError(w, http.StatusBadRequest, "invalid_pin")
		return
	}
	st, ok := guestOTPStateFor(s)
	if !ok {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	phone, token, ok := st.signer.Open("challenge", req.Challenge)
	if !ok {
		writeError(w, http.StatusBadRequest, "otp_expired")
		return
	}
	sum := sha256.Sum256([]byte(req.Challenge))
	attemptKey := "otp:verify:" + hex.EncodeToString(sum[:])
	st.mu.Lock()
	blocked := st.limiter.Blocked(attemptKey, 5, guestOTPWindow)
	if !blocked {
		st.limiter.Record(attemptKey, guestOTPWindow)
	}
	st.mu.Unlock()
	if blocked {
		writeError(w, http.StatusTooManyRequests, "rate_limited")
		return
	}
	if st.provider == nil {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	err := st.provider.Verify(r.Context(), token, req.PIN)
	if errors.Is(err, otp.ErrInvalidPIN) {
		writeError(w, http.StatusBadRequest, "invalid_pin")
		return
	}
	if err != nil {
		writeError(w, http.StatusServiceUnavailable, "otp_unavailable")
		return
	}
	proof := st.signer.Seal("proof", phone, "", guestOTPProofTTL)
	writeJSON(w, http.StatusOK, map[string]string{"proof": proof})
}

func (s *Server) checkoutOTPStatus(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var req guestOTPPhoneBody
	if !guestOTPDecodeJSON(w, r, &req) {
		return
	}
	if s.guestOTPSignedIn(r) {
		writeJSON(w, http.StatusOK, map[string]bool{"required": false})
		return
	}
	if _, ok := otp.NormalizeMobile(req.Phone); !ok {
		writeError(w, http.StatusBadRequest, "invalid_phone")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"required": !s.guestPhoneVerified(r, req.Phone)})
}

func guestOTPValidPIN(pin string) bool {
	if len(pin) < 4 || len(pin) > 8 {
		return false
	}
	for i := 0; i < len(pin); i++ {
		if pin[i] < '0' || pin[i] > '9' {
			return false
		}
	}
	return true
}

func (s *Server) guestOTPSignedIn(r *http.Request) bool {
	token := r.Header.Get("Session-Token")
	if len(token) < 1 || len(token) > 128 {
		return false
	}
	if s.authDeps == nil || s.authDeps.Sessions == nil {
		return false
	}
	_, ok, err := s.authDeps.Sessions.Lookup(r.Context(), token)
	return err == nil && ok
}

func (s *Server) guestPhoneVerified(r *http.Request, phone string) bool {
	st, configured := guestOTPStateFor(s)
	if !configured {
		return true
	}
	if s.guestOTPSignedIn(r) {
		return true
	}
	proof := r.Header.Get("Phone-Proof")
	if len(proof) == 0 || len(proof) > 1024 {
		return false
	}
	normalized, ok := otp.NormalizeMobile(phone)
	if !ok {
		return false
	}
	proofPhone, _, ok := st.signer.Open("proof", proof)
	return ok && proofPhone == normalized
}

func checkoutPhoneDigits(s string) string {
	digits := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		if s[i] >= '0' && s[i] <= '9' {
			digits = append(digits, s[i])
		}
	}
	return string(digits)
}
