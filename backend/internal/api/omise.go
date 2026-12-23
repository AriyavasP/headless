package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"headless/backend/internal/omise"
	"headless/backend/internal/wporder"
)

const (
	omiseConfirmMaxBody = 4 << 10
	omiseWebhookMaxBody = 64 << 10
)

var (
	omiseOrderKeyPattern = regexp.MustCompile(`^wc_order_[A-Za-z0-9]{6,40}$`)
	omiseChargeIDPattern = regexp.MustCompile(`^chrg_[A-Za-z0-9_]{6,64}$`)
)

type OmiseDeps struct {
	Client     omise.Client
	Orders     wporder.Client
	ReturnBase string
	Log        *slog.Logger
}

type omiseConfirmResponse struct {
	Status        string               `json:"status"`
	OrderNumber   string               `json:"order_number"`
	PaymentMethod string               `json:"payment_method,omitempty"`
	QRURL         string               `json:"qr_url,omitempty"`
	AuthorizeURL  string               `json:"authorize_url,omitempty"`
	TotalMinor    int                  `json:"total_minor,omitempty"`
	ExpiresAt     string               `json:"expires_at,omitempty"`
	Order         *wporder.OrderDetail `json:"order,omitempty"`
}

type orderDetail struct {
	Status     string
	Number     string
	Method     string
	QR         string
	Authorize  string
	TotalMinor int
	ExpiresAt  string
	Detail     wporder.OrderDetail
}

func (s *Server) omiseConfigured() bool {
	return s.omise != nil && s.omise.Client != nil && s.omise.Orders != nil
}

func (s *Server) omiseLogger() *slog.Logger {
	if s.omise != nil && s.omise.Log != nil {
		return s.omise.Log
	}
	if s.log != nil {
		return s.log
	}
	return slog.Default()
}

func (s *Server) omiseRoutes(mux *http.ServeMux) {
	if s.omise == nil {
		return
	}
	mux.HandleFunc("POST /api/omise/confirm", s.omiseConfirm)
	mux.HandleFunc("POST /api/omise/webhook", s.omiseWebhook)
}

func omiseDecodeJSON(w http.ResponseWriter, r *http.Request, dst any, max int64, strict bool) bool {
	r.Body = http.MaxBytesReader(w, r.Body, max)
	dec := json.NewDecoder(r.Body)
	if strict {
		dec.DisallowUnknownFields()
	}
	if err := dec.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return false
	}
	if strict {
		var extra json.RawMessage
		if err := dec.Decode(&extra); err != io.EOF {
			writeError(w, http.StatusBadRequest, "invalid request")
			return false
		}
	}
	return true
}

func writeOmiseOK(w http.ResponseWriter) {
	writeJSON(w, http.StatusOK, struct {
		OK bool `json:"ok"`
	}{OK: true})
}

func (s *Server) omiseConfirm(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var req struct {
		Order int    `json:"order"`
		Key   string `json:"key"`
	}
	if !omiseDecodeJSON(w, r, &req, omiseConfirmMaxBody, true) {
		return
	}
	if req.Order <= 0 || !omiseOrderKeyPattern.MatchString(req.Key) {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	detail, err := s.reconcileOrderDetail(r.Context(), req.Order, req.Key, "")
	if err != nil {
		if errors.Is(err, wporder.ErrNotFound) || errors.Is(err, omise.ErrNotFound) {
			writeError(w, http.StatusNotFound, "not_found")
			return
		}
		s.upstreamError(w, err)
		return
	}
	resp := omiseConfirmResponse{Status: detail.Status, OrderNumber: detail.Number}
	resp.PaymentMethod = detail.Method
	if detail.Status == "pending" {
		resp.QRURL = detail.QR
		resp.AuthorizeURL = detail.Authorize
		resp.TotalMinor = detail.TotalMinor
		resp.ExpiresAt = detail.ExpiresAt
		resp.Order = &detail.Detail
	}
	if detail.Status == "paid" {
		resp.TotalMinor = detail.TotalMinor
		resp.Order = &detail.Detail
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) omiseWebhook(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var event struct {
		Key  string `json:"key"`
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if !omiseDecodeJSON(w, r, &event, omiseWebhookMaxBody, false) {
		return
	}
	if !strings.HasPrefix(event.Key, "charge.") || !omiseChargeIDPattern.MatchString(event.Data.ID) {
		writeOmiseOK(w)
		return
	}
	if s.omise == nil || s.omise.Client == nil {
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	charge, err := s.omise.Client.GetCharge(r.Context(), event.Data.ID)
	if err != nil {
		if errors.Is(err, omise.ErrNotFound) {
			writeOmiseOK(w)
			return
		}
		s.omiseLogger().Warn("omise webhook charge lookup failed", "charge_id", event.Data.ID, "err", err)
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	orderID, err := strconv.Atoi(charge.Metadata["order_id"])
	orderKey := charge.Metadata["order_key"]
	if err != nil || orderID <= 0 || !omiseOrderKeyPattern.MatchString(orderKey) {
		writeOmiseOK(w)
		return
	}
	chargeID := charge.ID
	if chargeID == "" {
		chargeID = event.Data.ID
	}
	// Wake the waiting page before the slow WooCommerce update. It is only a hint: the page
	// navigates on the result of /api/omise/confirm, which verifies the payment itself.
	if s.paySocket != nil {
		switch {
		case charge.Status == "successful" && charge.Paid:
			s.paySocket.notifier.Publish(orderID, "paid")
		case charge.Status == "failed" || charge.Status == "expired" || charge.Status == "reversed":
			s.paySocket.notifier.Publish(orderID, "failed")
		}
	}
	if _, _, err := s.reconcileOrder(r.Context(), orderID, orderKey, chargeID); err != nil {
		if errors.Is(err, wporder.ErrNotFound) || errors.Is(err, omise.ErrNotFound) {
			writeOmiseOK(w)
			return
		}
		s.omiseLogger().Warn("omise webhook reconcile failed", "order_id", orderID, "charge_id", chargeID, "err", err)
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeOmiseOK(w)
}

func (s *Server) reconcileOrder(ctx context.Context, id int, key, chargeID string) (status string, number string, err error) {
	detail, err := s.reconcileOrderDetail(ctx, id, key, chargeID)
	return detail.Status, detail.Number, err
}

func (s *Server) reconcileOrderDetailInner(ctx context.Context, id int, key, chargeID string) (orderDetail, error) {
	if s.omise == nil || s.omise.Orders == nil {
		return orderDetail{}, wporder.ErrUnavailable
	}
	order, err := s.omise.Orders.Order(ctx, id, key)
	if err != nil {
		return orderDetail{}, err
	}
	detail := orderDetail{
		Number:     order.Number,
		Method:     order.PaymentMethod,
		TotalMinor: order.TotalMinor,
		Detail:     order.Detail,
	}
	if order.Status == "processing" || order.Status == "completed" {
		detail.Status = "paid"
		return detail, nil
	}
	if chargeID == "" {
		chargeID = order.ChargeID
	}
	if chargeID == "" {
		detail.Status = "pending"
		return detail, nil
	}
	if s.omise.Client == nil {
		return detail, omise.ErrUnavailable
	}
	charge, err := s.omise.Client.GetCharge(ctx, chargeID)
	if err != nil {
		return detail, err
	}
	detail.ExpiresAt = charge.ExpiresAt
	qrURL := omiseHTTPSURL(charge.Source.ScannableImageURL, s.wooBaseURL)
	if charge.Metadata["order_id"] != strconv.Itoa(id) {
		s.omiseLogger().Warn("omise charge order mismatch", "order_id", id, "charge_id", charge.ID)
		detail.Status = "pending"
		detail.QR = qrURL
		return detail, nil
	}
	if strings.ToLower(charge.Currency) != "thb" {
		s.omiseLogger().Warn("omise charge currency mismatch", "order_id", id, "charge_id", charge.ID, "currency", charge.Currency)
		detail.Status = "pending"
		detail.QR = qrURL
		return detail, nil
	}
	if charge.Status == "successful" && charge.Paid {
		if charge.Amount != order.TotalMinor {
			s.omiseLogger().Warn("omise charge amount mismatch", "order_id", id, "charge_id", charge.ID, "amount", charge.Amount, "order_total", order.TotalMinor)
			detail.Status = "pending"
			detail.QR = qrURL
			return detail, nil
		}
		if _, err := s.omise.Orders.ReportPayment(ctx, id, key, wporder.OutcomePaid, charge.ID, charge.Amount); err != nil {
			if errors.Is(err, wporder.ErrAmountMismatch) || errors.Is(err, wporder.ErrChargeMismatch) {
				s.omiseLogger().Warn("omise paid report refused", "order_id", id, "charge_id", charge.ID, "err", err)
				detail.Status = "pending"
				detail.QR = qrURL
				return detail, nil
			}
			return detail, err
		}
		detail.Status = "paid"
		return detail, nil
	}
	switch charge.Status {
	case "failed", "expired", "reversed":
		if _, err := s.omise.Orders.ReportPayment(ctx, id, key, wporder.OutcomeFailed, charge.ID, 0); err != nil {
			return detail, err
		}
		detail.Status = "failed"
		return detail, nil
	}
	detail.Status = "pending"
	detail.QR = qrURL
	if qrURL == "" {
		detail.Authorize = omiseHTTPSURL(charge.AuthorizeURI, s.wooBaseURL)
	}
	return detail, nil
}

func (s *Server) checkoutOmise(w http.ResponseWriter, r *http.Request, req checkoutRequest, out checkoutOrderResponse) {
	if s.omise == nil || s.omise.Client == nil || s.omise.Orders == nil {
		writeError(w, http.StatusServiceUnavailable, "payment_unavailable")
		return
	}
	deps := s.omise
	id := out.OrderID
	key := out.OrderKey
	order, err := deps.Orders.Order(r.Context(), id, key)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	if order.Status != "pending" {
		writeError(w, http.StatusConflict, "invalid order state")
		return
	}
	number := order.Number
	if number == "" && out.OrderNumber != nil {
		number = *out.OrderNumber
	}
	out.OrderID = id
	out.OrderKey = key
	out.PaymentMethod = req.PaymentMethod
	out.Status = order.Status
	if number != "" {
		out.OrderNumber = &number
	} else {
		out.OrderNumber = nil
	}
	bucket := strconv.FormatInt(time.Now().Unix()/300, 10)
	sum := sha256.Sum256([]byte(req.PaymentMethod + "|" + req.OmiseToken + "|" + req.Bank + "|" + req.TruemoneyPhone + "|" + bucket))
	h := hex.EncodeToString(sum[:])[:12]
	chargeReq := omise.ChargeRequest{
		Amount:         order.TotalMinor,
		Currency:       "thb",
		Description:    "Order #" + number,
		ReturnURI:      deps.ReturnBase + "/checkout/return/?order=" + strconv.Itoa(id) + "&key=" + url.QueryEscape(key) + "&pm=" + url.QueryEscape(req.PaymentMethod),
		Metadata:       map[string]string{"order_id": strconv.Itoa(id), "order_key": key},
		IdempotencyKey: "rea-" + strconv.Itoa(id) + "-" + h,
	}
	switch req.PaymentMethod {
	case "omise":
		chargeReq.Card = req.OmiseToken
	case "omise_promptpay":
		chargeReq.SourceType = "promptpay"
	case "omise_rabbit_linepay":
		chargeReq.SourceType = "rabbit_linepay"
	case "omise_truemoney":
		chargeReq.SourceType = "truemoney"
		chargeReq.SourcePhone = req.TruemoneyPhone
	}
	charge, err := deps.Client.CreateCharge(r.Context(), chargeReq)
	if err != nil {
		if errors.Is(err, omise.ErrRejected) {
			// The customer only sees payment_failed, so the reason (declined card, expired key, disabled channel) must reach the log.
			s.omiseLogger().Warn("omise charge rejected", "order_id", id, "method", req.PaymentMethod, "err", err)
			if _, reportErr := deps.Orders.ReportPayment(r.Context(), id, key, wporder.OutcomeFailed, "", 0); reportErr != nil {
				if errors.Is(reportErr, wporder.ErrUnavailable) {
					s.upstreamError(w, reportErr)
					return
				}
				s.omiseLogger().Warn("omise rejected charge report failed", "order_id", id, "err", reportErr)
			}
			writeError(w, http.StatusPaymentRequired, "payment_failed")
			return
		}
		s.upstreamError(w, err)
		return
	}
	if _, err := deps.Orders.ReportPayment(r.Context(), id, key, wporder.OutcomePending, charge.ID, 0); err != nil {
		s.omiseLogger().Warn("omise pending payment report failed", "order_id", id, "charge_id", charge.ID, "err", err)
	}
	if charge.Status == "successful" && charge.Paid {
		status, err := deps.Orders.ReportPayment(r.Context(), id, key, wporder.OutcomePaid, charge.ID, order.TotalMinor)
		if err != nil {
			s.upstreamError(w, err)
			return
		}
		if status != "" {
			out.Status = status
		} else {
			out.Status = "processing"
		}
		out.PaymentResult = checkoutPaymentResult{PaymentStatus: "success"}
		writeJSON(w, http.StatusOK, out)
		return
	}
	switch charge.Status {
	case "failed", "expired", "reversed":
		if _, err := deps.Orders.ReportPayment(r.Context(), id, key, wporder.OutcomeFailed, charge.ID, 0); err != nil {
			if errors.Is(err, wporder.ErrUnavailable) {
				s.upstreamError(w, err)
				return
			}
			s.omiseLogger().Warn("omise failed payment report failed", "order_id", id, "charge_id", charge.ID, "err", err)
		}
		writeError(w, http.StatusPaymentRequired, "payment_failed")
		return
	}
	out.PaymentResult = checkoutPaymentResult{
		PaymentStatus: "pending",
		RedirectURL:   omiseHTTPSURL(charge.AuthorizeURI, s.wooBaseURL),
		QRURL:         omiseHTTPSURL(charge.Source.ScannableImageURL, s.wooBaseURL),
	}
	if out.PaymentResult.QRURL != "" {
		// A scannable code is shown in our own UI; the sandbox also returns an authorize page that would skip it.
		out.PaymentResult.RedirectURL = ""
	}
	writeJSON(w, http.StatusOK, out)
}

func omiseHTTPSURL(raw, wooBaseURL string) string {
	safe := checkoutSafeRedirectURL(raw, wooBaseURL)
	if safe == "" {
		return ""
	}
	u, err := url.Parse(safe)
	if err != nil || !strings.EqualFold(u.Scheme, "https") {
		return ""
	}
	return safe
}
