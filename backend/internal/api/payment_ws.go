package api

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"headless/backend/internal/wporder"
)

// PaymentNotifier fans out "order N changed" events. In-memory for one instance; a Redis Pub/Sub implementation can replace it later.
type PaymentNotifier interface {
	Subscribe(orderID int) (events <-chan string, cancel func())
	Publish(orderID int, status string)
}

type memoryNotifier struct {
	mu   sync.Mutex
	subs map[int]map[*subscription]struct{}
}

type subscription struct {
	ch      chan string
	orderID int
	once    sync.Once
	n       *memoryNotifier
}

func NewMemoryPaymentNotifier() PaymentNotifier {
	return &memoryNotifier{subs: make(map[int]map[*subscription]struct{})}
}

func (n *memoryNotifier) Subscribe(orderID int) (<-chan string, func()) {
	ch := make(chan string, 1)
	sub := &subscription{ch: ch, orderID: orderID, n: n}

	n.mu.Lock()
	if n.subs[orderID] == nil {
		n.subs[orderID] = make(map[*subscription]struct{})
	}
	n.subs[orderID][sub] = struct{}{}
	n.mu.Unlock()

	cancel := func() {
		sub.once.Do(func() {
			n.mu.Lock()
			delete(n.subs[sub.orderID], sub)
			if len(n.subs[sub.orderID]) == 0 {
				delete(n.subs, sub.orderID)
			}
			n.mu.Unlock()
			// The channel is never closed: Publish may still hold it and a send on a closed channel panics.
		})
	}
	return ch, cancel
}

func (n *memoryNotifier) Publish(orderID int, status string) {
	n.mu.Lock()
	subs := n.subs[orderID]
	if subs == nil {
		n.mu.Unlock()
		return
	}
	list := make([]*subscription, 0, len(subs))
	for sub := range subs {
		list = append(list, sub)
	}
	n.mu.Unlock()

	for _, sub := range list {
		select {
		case sub.ch <- status:
		default:
		}
	}
}

type paymentSocket struct {
	notifier       PaymentNotifier
	originPatterns []string
	tickets        *ticketStore
}

type ticket struct {
	orderID int
	expires time.Time
}

type ticketStore struct {
	mu      sync.Mutex
	tickets map[string]ticket
}

func newTicketStore() *ticketStore {
	return &ticketStore{tickets: make(map[string]ticket)}
}

func (ts *ticketStore) insert(orderID int) (string, error) {
	ts.mu.Lock()
	defer ts.mu.Unlock()

	now := time.Now()
	for token, t := range ts.tickets {
		if t.expires.Before(now) {
			delete(ts.tickets, token)
		}
	}
	if len(ts.tickets) >= 10000 {
		return "", errors.New("ticket capacity reached")
	}

	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	ts.tickets[token] = ticket{orderID: orderID, expires: now.Add(60 * time.Second)}
	return token, nil
}

func (ts *ticketStore) consume(token string) (int, bool) {
	ts.mu.Lock()
	defer ts.mu.Unlock()

	t, ok := ts.tickets[token]
	if !ok {
		return 0, false
	}
	delete(ts.tickets, token) // single use
	if time.Now().After(t.expires) {
		return 0, false
	}
	return t.orderID, true
}

func (s *Server) WithPaymentSocket(n PaymentNotifier, originPatterns []string) *Server {
	s.paySocket = &paymentSocket{
		notifier:       n,
		originPatterns: originPatterns,
		tickets:        newTicketStore(),
	}
	return s
}

func (s *Server) reconcileOrderDetail(ctx context.Context, id int, key, chargeID string) (orderDetail, error) {
	detail, err := s.reconcileOrderDetailInner(ctx, id, key, chargeID)
	if err == nil && (detail.Status == "paid" || detail.Status == "failed") && s.paySocket != nil {
		s.paySocket.notifier.Publish(id, detail.Status)
	}
	return detail, err
}

func (s *Server) paymentSocketRoutes(mux *http.ServeMux) {
	if s.paySocket == nil || !s.omiseConfigured() {
		return
	}
	mux.HandleFunc("POST /api/omise/ws-ticket", s.paymentWSTicket)
	mux.HandleFunc("GET /ws/payment", s.paymentWS)
}

func (s *Server) paymentWSTicket(w http.ResponseWriter, r *http.Request) {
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

	_, err := s.omise.Orders.Order(r.Context(), req.Order, req.Key)
	if err != nil {
		if errors.Is(err, wporder.ErrNotFound) {
			writeError(w, http.StatusNotFound, "not_found")
			return
		}
		s.upstreamError(w, err)
		return
	}

	token, err := s.paySocket.tickets.insert(req.Order)
	if err != nil {
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"ticket": token})
}

var concurrentPaymentSockets int64

const maxConcurrentPaymentSockets = 1000

func (s *Server) paymentWS(w http.ResponseWriter, r *http.Request) {
	if atomic.AddInt64(&concurrentPaymentSockets, 1) > maxConcurrentPaymentSockets {
		atomic.AddInt64(&concurrentPaymentSockets, -1)
		writeError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	defer atomic.AddInt64(&concurrentPaymentSockets, -1)

	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		OriginPatterns: s.paySocket.originPatterns,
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
	orderID, ok := s.paySocket.tickets.consume(authMsg.Data.Ticket)
	if !ok {
		conn.Close(websocket.StatusPolicyViolation, "invalid ticket")
		return
	}

	events, cancel := s.paySocket.notifier.Subscribe(orderID)
	defer cancel()

	// Send ready before waiting for events.
	if err := writeWSJSON(r.Context(), conn, map[string]string{"type": "ready"}); err != nil {
		return
	}

	ctx, ctxCancel := context.WithTimeout(r.Context(), 6*time.Minute)
	defer ctxCancel()

	pingTicker := time.NewTicker(25 * time.Second)
	defer pingTicker.Stop()

	// CloseRead returns at once; its context is cancelled when the client goes away.
	readCtx := conn.CloseRead(ctx)

	for {
		select {
		case status := <-events:
			writeWSJSON(ctx, conn, map[string]any{
				"type": "payment.status",
				"data": map[string]string{"status": status},
			})
			conn.Close(websocket.StatusNormalClosure, "payment updated")
			return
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

func writeWSJSON(ctx context.Context, conn *websocket.Conn, v any) error {
	writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	data, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return conn.Write(writeCtx, websocket.MessageText, data)
}
