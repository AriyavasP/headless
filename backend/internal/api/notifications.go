package api

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"net/http"
	"strconv"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"headless/backend/internal/notification"
)

type notifications struct {
	store          notification.Store
	secret         string
	originPatterns []string
	hub            *notificationHub
	tickets        *ticketStore
}

type notificationHub struct {
	mu   sync.Mutex
	subs map[int64]map[chan notification.Notification]struct{}
}

func newNotificationHub() *notificationHub {
	return &notificationHub{subs: make(map[int64]map[chan notification.Notification]struct{})}
}

func (h *notificationHub) subscribe(userID int64) (<-chan notification.Notification, func()) {
	ch := make(chan notification.Notification, 8)
	h.mu.Lock()
	if h.subs[userID] == nil {
		h.subs[userID] = make(map[chan notification.Notification]struct{})
	}
	h.subs[userID][ch] = struct{}{}
	h.mu.Unlock()

	var once sync.Once
	cancel := func() {
		once.Do(func() {
			h.mu.Lock()
			delete(h.subs[userID], ch)
			if len(h.subs[userID]) == 0 {
				delete(h.subs, userID)
			}
			h.mu.Unlock()
			// Channel is never closed.
		})
	}
	return ch, cancel
}

func (h *notificationHub) publish(userID int64, n notification.Notification) {
	h.mu.Lock()
	subs := h.subs[userID]
	if subs == nil {
		h.mu.Unlock()
		return
	}
	list := make([]chan notification.Notification, 0, len(subs))
	for ch := range subs {
		list = append(list, ch)
	}
	h.mu.Unlock()

	for _, ch := range list {
		select {
		case ch <- n:
		default:
		}
	}
}

// WithNotifications enables order status notification endpoints.
func (s *Server) WithNotifications(store notification.Store, secret string, originPatterns []string) *Server {
	s.notify = &notifications{
		store:          store,
		secret:         secret,
		originPatterns: originPatterns,
		hub:            newNotificationHub(),
		tickets:        newTicketStore(),
	}
	return s
}

func (s *Server) notificationRoutes(mux *http.ServeMux) {
	if s.notify == nil || s.authDeps == nil || s.authDeps.Sessions == nil {
		return
	}
	n := s.notify

	mux.HandleFunc("GET /api/notifications", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		items, unread, err := n.store.List(r.Context(), userID, 20)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeNotificationList(w, items, unread)
	})

	mux.HandleFunc("POST /api/notifications/read", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		if err := n.store.MarkAllRead(r.Context(), userID); err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		items, unread, err := n.store.List(r.Context(), userID, 20)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeNotificationList(w, items, unread)
	})

	mux.HandleFunc("POST /api/notifications/{id}/read", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		idStr := r.PathValue("id")
		id, err := strconv.ParseInt(idStr, 10, 64)
		if err != nil || id <= 0 {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if err := n.store.MarkRead(r.Context(), userID, id); err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		items, unread, err := n.store.List(r.Context(), userID, 20)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeNotificationList(w, items, unread)
	})

	mux.HandleFunc("POST /api/notifications/ws-ticket", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		token, err := n.tickets.insert(int(userID)) // int64 to int is safe on 64-bit
		if err != nil {
			writeError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"ticket": token})
	})

	mux.HandleFunc("POST /api/notifications/webhook", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		if !checkSecret(r.Header.Get("X-REA-Secret"), n.secret) {
			writeError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 4*1024)
		var req struct {
			OrderID          int64  `json:"order_id"`
			OrderNumber      string `json:"order_number"`
			UserID           int64  `json:"user_id"`
			Type             string `json:"type"`
			TotalMinor       int64  `json:"total_minor"`
			TrackingProvider string `json:"tracking_provider"`
			TrackingNumber   string `json:"tracking_number"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if !validNotificationType(req.Type) ||
			req.OrderID <= 0 || req.UserID <= 0 || req.TotalMinor < 0 ||
			len(req.OrderNumber) > 100 || len(req.TrackingProvider) > 100 || len(req.TrackingNumber) > 100 {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}

		nw := notification.Notification{
			UserID:           req.UserID,
			OrderID:          req.OrderID,
			OrderNumber:      req.OrderNumber,
			Type:             req.Type,
			TotalMinor:       req.TotalMinor,
			TrackingProvider: req.TrackingProvider,
			TrackingNumber:   req.TrackingNumber,
		}
		saved, created, err := n.store.Add(r.Context(), nw)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		if created {
			n.hub.publish(req.UserID, saved)
		}
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	})

	mux.HandleFunc("GET /ws/notifications", s.notificationWS)
}

func writeNotificationList(w http.ResponseWriter, items []notification.Notification, unread int) {
	if items == nil {
		items = []notification.Notification{}
	}
	outItems := make([]map[string]any, len(items))
	for i, n := range items {
		outItems[i] = map[string]any{
			"id":               n.ID,
			"orderId":          n.OrderID,
			"orderNumber":      n.OrderNumber,
			"type":             n.Type,
			"totalMinor":       n.TotalMinor,
			"trackingProvider": n.TrackingProvider,
			"trackingNumber":   n.TrackingNumber,
			"createdAt":        n.CreatedAt.UTC().Format(time.RFC3339),
			"read":             n.Read,
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"unread": unread,
		"items":  outItems,
	})
}

func checkSecret(got, want string) bool {
	if want == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

func validNotificationType(t string) bool {
	switch t {
	case "payment_success", "order_received", "shipped", "cancelled", "refunded", "processing":
		return true
	}
	return false
}

var concurrentNotificationSockets int64

const maxConcurrentNotificationSockets = 2000

func (s *Server) notificationWS(w http.ResponseWriter, r *http.Request) {
	n := s.notify
	if atomic.AddInt64(&concurrentNotificationSockets, 1) > maxConcurrentNotificationSockets {
		atomic.AddInt64(&concurrentNotificationSockets, -1)
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	defer atomic.AddInt64(&concurrentNotificationSockets, -1)

	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		OriginPatterns: n.originPatterns,
	})
	if err != nil {
		return
	}
	defer conn.Close(websocket.StatusInternalError, "connection closed")

	conn.SetReadLimit(1024)

	// First message: auth within 5 seconds.
	authCtx, authCancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer authCancel()
	typ, data, err := conn.Read(authCtx)
	if err != nil {
		return
	}
	if typ != websocket.MessageText {
		conn.Close(websocket.StatusPolicyViolation, "expected text")
		return
	}
	var authMsg struct {
		Type string `json:"type"`
		Data struct {
			Ticket string `json:"ticket"`
		} `json:"data"`
	}
	if err := json.Unmarshal(data, &authMsg); err != nil || authMsg.Type != "auth" || authMsg.Data.Ticket == "" {
		conn.Close(websocket.StatusPolicyViolation, "invalid auth")
		return
	}
	userIDInt, ok := n.tickets.consume(authMsg.Data.Ticket)
	if !ok {
		conn.Close(websocket.StatusPolicyViolation, "invalid ticket")
		return
	}
	userID := int64(userIDInt)

	events, cancel := n.hub.subscribe(userID)
	defer cancel()

	// Send ready before waiting for events.
	if err := writeWSJSON(r.Context(), conn, map[string]string{"type": "ready"}); err != nil {
		return
	}

	ctx, ctxCancel := context.WithTimeout(r.Context(), 15*time.Minute)
	defer ctxCancel()

	pingTicker := time.NewTicker(25 * time.Second)
	defer pingTicker.Stop()

	// CloseRead returns at once; its context is cancelled when the client goes away.
	readCtx := conn.CloseRead(ctx)

	for {
		select {
		case event := <-events:
			item := map[string]any{
				"id":               event.ID,
				"orderId":          event.OrderID,
				"orderNumber":      event.OrderNumber,
				"type":             event.Type,
				"totalMinor":       event.TotalMinor,
				"trackingProvider": event.TrackingProvider,
				"trackingNumber":   event.TrackingNumber,
				"createdAt":        event.CreatedAt.UTC().Format(time.RFC3339),
				"read":             event.Read,
			}
			writeWSJSON(ctx, conn, map[string]any{
				"type": "notification",
				"data": item,
			})
			// Socket stays open for more events.
		case <-pingTicker.C:
			writeCtx, writeCancel := context.WithTimeout(ctx, 5*time.Second)
			err := conn.Ping(writeCtx)
			writeCancel()
			if err != nil {
				return
			}
		case <-ctx.Done():
			return
		case <-readCtx.Done():
			return
		}
	}
}
