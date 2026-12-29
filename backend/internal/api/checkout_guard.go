package api

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"headless/backend/internal/checkoutguard"
)

func (s *Server) WithCheckoutGuard(g checkoutguard.Guard) *Server {
	s.checkoutGuard = g
	return s
}

func (s *Server) guardedCheckout(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	// Cart reads during checkout must see the same member identity as the cart routes.
	r = r.WithContext(s.checkoutCustomerContext(r))
	token := r.Header.Get("Cart-Token")
	if token == "" {
		s.checkoutPost(w, r)
		return
	}

	// Read body once, keep bytes, and restore for checkoutPost.
	bodyBytes, err := io.ReadAll(http.MaxBytesReader(w, r.Body, checkoutMaxBody))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	r.Body = io.NopCloser(bytes.NewReader(bodyBytes))

	var strictReq checkoutRequest
	strictDec := json.NewDecoder(bytes.NewReader(bodyBytes))
	strictDec.DisallowUnknownFields()
	if err := strictDec.Decode(&strictReq); err != nil {
		s.checkoutPost(w, r)
		return
	}
	var extra json.RawMessage
	if err := strictDec.Decode(&extra); err != io.EOF {
		s.checkoutPost(w, r)
		return
	}
	if !checkoutValidate(&bufferedResponseWriter{header: make(http.Header)}, strictReq) ||
		(checkoutOmiseMethod(strictReq.PaymentMethod) && !s.omiseConfigured()) {
		s.checkoutPost(w, r)
		return
	}

	var req checkoutRequest
	if err := json.Unmarshal(bodyBytes, &req); err != nil {
		// Decode failed; let checkoutPost produce its own 400.
		s.checkoutPost(w, r)
		return
	}

	sessionKey := checkoutSessionKey(token)

	// Best effort: extend write deadline.
	if rc := http.NewResponseController(w); rc != nil {
		_ = rc.SetWriteDeadline(time.Now().Add(100 * time.Second))
	}

	acquireCtx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	lease, err := s.checkoutGuard.Acquire(acquireCtx, sessionKey)
	if err != nil {
		if errors.Is(err, checkoutguard.ErrBusy) {
			writeError(w, http.StatusConflict, "checkout_in_progress")
			return
		}
		s.upstreamError(w, err)
		return
	}
	defer func() {
		releaseCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = lease.Release(releaseCtx)
	}()

	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 90*time.Second)
	defer cancel()
	r = r.WithContext(ctx)

	var cart *checkoutCart
	var fingerprint string
	// Omise attempts always need the cart, so the first one stores a fingerprint a second click can match.
	if lease.Previous() != nil || checkoutOmiseMethod(req.PaymentMethod) {
		res, err := s.cart.Do(ctx, http.MethodGet, "/cart", token, nil)
		if err != nil {
			s.upstreamError(w, err)
			return
		}
		if res.Status == http.StatusOK {
			var c checkoutCart
			if json.Unmarshal(res.Body, &c) == nil {
				cart = &c
				fingerprint = checkoutFingerprint(req, c)
			}
		}
	}

	// Replay logic.
	if prev := lease.Previous(); prev != nil && cart != nil {
		var prevResp checkoutOrderResponse
		if json.Unmarshal(prev.Response, &prevResp) == nil {
			if checkoutOmiseMethod(prevResp.PaymentMethod) {
				if !s.omiseConfigured() {
					s.upstreamError(w, errors.New("omise not configured"))
					return
				}
				order, err := s.omise.Orders.Order(ctx, prevResp.OrderID, prevResp.OrderKey)
				if err != nil {
					s.upstreamError(w, err)
					return
				}
				if order.Status == "failed" || order.Status == "cancelled" {
					// never replay, fall through to checkoutPost
				} else if order.Status == "pending" || order.Status == "processing" || order.Status == "completed" || order.Status == "on-hold" {
					if (prevResp.PaymentMethod != "omise" || order.Status != "pending" || lease.Waited()) &&
						(len(cart.Items) == 0 || (prev.Fingerprint != "" && prev.Fingerprint == fingerprint)) {
						w.Header().Set("Content-Type", "application/json")
						w.WriteHeader(http.StatusOK)
						w.Write(prev.Response)
						return
					}
				}
			} else {
				// Non Omise previous: replay only when cart is empty.
				if len(cart.Items) == 0 {
					w.Header().Set("Content-Type", "application/json")
					w.WriteHeader(http.StatusOK)
					w.Write(prev.Response)
					return
				}
			}
		}
	}

	rec := &bufferedResponseWriter{
		header: make(http.Header),
	}
	s.checkoutPost(rec, r)

	if rec.status == http.StatusOK {
		completeCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := lease.Complete(completeCtx, checkoutguard.Record{
			Fingerprint: fingerprint,
			Response:    rec.body.Bytes(),
		}); err != nil {
			if s.log != nil {
				s.log.Error("checkout guard complete failed", "err", err)
			} else {
				slog.Default().Error("checkout guard complete failed", "err", err)
			}
		}
	}

	for k, vv := range rec.header {
		for _, v := range vv {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(rec.status)
	w.Write(rec.body.Bytes())
}

func checkoutSessionKey(token string) string {
	parts := strings.Split(token, ".")
	if len(parts) == 3 {
		payload, err := base64.RawURLEncoding.DecodeString(parts[1])
		if err == nil {
			var claims struct {
				UserID json.RawMessage `json:"user_id"`
			}
			if json.Unmarshal(payload, &claims) == nil && len(claims.UserID) > 0 {
				var uidStr string
				if err := json.Unmarshal(claims.UserID, &uidStr); err == nil && uidStr != "" {
					return checkoutHash("uid:" + uidStr)
				}
				var uidNum float64
				if err := json.Unmarshal(claims.UserID, &uidNum); err == nil && uidNum > 0 {
					return checkoutHash("uid:" + strings.TrimRight(strings.TrimRight(strconv.FormatFloat(uidNum, 'f', -1, 64), "0"), "."))
				}
			}
		}
	}
	return checkoutHash("token:" + token)
}

func checkoutHash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

func checkoutFingerprint(req checkoutRequest, cart checkoutCart) string {
	// Card token changes per click; exclude it.
	reqCopy := req
	reqCopy.OmiseToken = ""
	reqJSON, _ := json.Marshal(reqCopy)

	items := make([]checkoutCartItem, len(cart.Items))
	copy(items, cart.Items)
	sort.Slice(items, func(i, j int) bool { return items[i].Key < items[j].Key })
	itemsJSON, _ := json.Marshal(items)

	sum := sha256.Sum256(append(reqJSON, itemsJSON...))
	return hex.EncodeToString(sum[:])
}

type bufferedResponseWriter struct {
	header http.Header
	status int
	body   bytes.Buffer
}

func (w *bufferedResponseWriter) Header() http.Header {
	return w.header
}

func (w *bufferedResponseWriter) WriteHeader(code int) {
	w.status = code
}

func (w *bufferedResponseWriter) Write(b []byte) (int, error) {
	return w.body.Write(b)
}
