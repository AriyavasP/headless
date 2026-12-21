package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"headless/backend/internal/notification"
	"headless/backend/internal/session"
)

type notifTestEnv struct {
	mux      *http.ServeMux
	srv      *Server
	sessions *session.Memory
	store    notification.Store
	secret   string
}

func newNotifTestEnv(t *testing.T) *notifTestEnv {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := New(fakeFetcher{}, "", logger)
	sessions := session.NewMemory(time.Hour, nil)
	srv.WithAuth(AuthDeps{Sessions: sessions})
	store := notification.NewMemory()
	srv.WithNotifications(store, "test-secret", nil)
	mux := http.NewServeMux()
	srv.notificationRoutes(mux)
	return &notifTestEnv{
		mux:      mux,
		srv:      srv,
		sessions: sessions,
		store:    store,
		secret:   "test-secret",
	}
}

func (e *notifTestEnv) token(t *testing.T, userID int64) string {
	t.Helper()
	token, err := e.sessions.Create(context.Background(), userID)
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func notifTestWebhook(t *testing.T, env *notifTestEnv, secret string, body map[string]any) *httptest.ResponseRecorder {
	headers := map[string]string{}
	if secret != "" {
		headers["X-REA-Secret"] = secret
	}
	return doJSON(t, env.mux, http.MethodPost, "/api/notifications/webhook", body, headers)
}

func notifTestGetNotifications(t *testing.T, env *notifTestEnv, token string) (int, []map[string]any) {
	t.Helper()
	rec := doJSON(t, env.mux, http.MethodGet, "/api/notifications", nil, map[string]string{"Session-Token": token})
	if rec.Code != http.StatusOK {
		t.Fatalf("GET notifications status %d body %s", rec.Code, rec.Body.String())
	}
	var body struct {
		Unread int              `json:"unread"`
		Items  []map[string]any `json:"items"`
	}
	decodeJSON(t, rec, &body)
	return body.Unread, body.Items
}

func notifTestRead(t *testing.T, env *notifTestEnv, token string) *httptest.ResponseRecorder {
	return doJSON(t, env.mux, http.MethodPost, "/api/notifications/read", nil, map[string]string{"Session-Token": token})
}

func notifTestMarkOneRead(t *testing.T, env *notifTestEnv, token string, id int64) *httptest.ResponseRecorder {
	return doJSON(t, env.mux, http.MethodPost, fmt.Sprintf("/api/notifications/%d/read", id), nil, map[string]string{"Session-Token": token})
}

func notifTestWebsocketTicket(t *testing.T, env *notifTestEnv, token string) string {
	t.Helper()
	rec := doJSON(t, env.mux, http.MethodPost, "/api/notifications/ws-ticket", nil, map[string]string{"Session-Token": token})
	if rec.Code != http.StatusOK {
		t.Fatalf("ws-ticket status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Ticket string `json:"ticket"`
	}
	decodeJSON(t, rec, &resp)
	if resp.Ticket == "" {
		t.Fatalf("empty ticket")
	}
	return resp.Ticket
}

func notifTestDialWS(t *testing.T, env *notifTestEnv, ticket string) *websocket.Conn {
	t.Helper()
	srv := httptest.NewServer(env.mux)
	defer srv.Close()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws/notifications"
	conn, _, err := websocket.Dial(context.Background(), wsURL, nil)
	if err != nil {
		t.Fatalf("websocket dial: %v", err)
	}
	// Send auth message.
	authMsg := map[string]any{
		"type": "auth",
		"data": map[string]string{"ticket": ticket},
	}
	authData, _ := json.Marshal(authMsg)
	writeCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := conn.Write(writeCtx, websocket.MessageText, authData); err != nil {
		conn.Close(websocket.StatusInternalError, "write auth")
		t.Fatalf("write auth: %v", err)
	}
	// Wait for ready.
	_, data, err := conn.Read(context.Background())
	if err != nil {
		conn.Close(websocket.StatusInternalError, "read ready")
		t.Fatalf("read ready: %v", err)
	}
	var ready map[string]any
	if err := json.Unmarshal(data, &ready); err != nil || ready["type"] != "ready" {
		conn.Close(websocket.StatusInternalError, "bad ready")
		t.Fatalf("bad ready message: %s", data)
	}
	return conn
}

func notifTestReadWSMessage(t *testing.T, conn *websocket.Conn, timeout time.Duration) map[string]any {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	_, data, err := conn.Read(ctx)
	if err != nil {
		t.Fatalf("read ws message: %v", err)
	}
	var msg map[string]any
	if err := json.Unmarshal(data, &msg); err != nil {
		t.Fatalf("unmarshal ws message: %v", err)
	}
	return msg
}

func TestNotificationsWebhookSecret(t *testing.T) {
	env := newNotifTestEnv(t)
	body := map[string]any{
		"order_id": 1, "order_number": "100", "user_id": 1,
		"type": "payment_success", "total_minor": 100,
		"tracking_provider": "", "tracking_number": "",
	}

	// Missing secret.
	rec := notifTestWebhook(t, env, "", body)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("missing secret status %d body %s", rec.Code, rec.Body.String())
	}

	// Wrong secret.
	rec = notifTestWebhook(t, env, "wrong", body)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("wrong secret status %d body %s", rec.Code, rec.Body.String())
	}
}

func TestNotificationsWebhookValidation(t *testing.T) {
	env := newNotifTestEnv(t)
	badTypes := []string{"", "bad", "payment"}
	for _, typ := range badTypes {
		rec := notifTestWebhook(t, env, env.secret, map[string]any{
			"order_id": 1, "order_number": "100", "user_id": 1,
			"type": typ, "total_minor": 100,
			"tracking_provider": "", "tracking_number": "",
		})
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("bad type %q status %d body %s", typ, rec.Code, rec.Body.String())
		}
	}
}

func TestNotificationsWebhookThenGetAndRead(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	// Send webhook for user 1.
	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 10, "order_number": "1001", "user_id": 1,
		"type": "shipped", "total_minor": 500,
		"tracking_provider": "UPS", "tracking_number": "1Z999",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// Check user 1 sees it unread.
	unread1, items1 := notifTestGetNotifications(t, env, token1)
	if unread1 != 1 {
		t.Fatalf("user1 unread = %d, want 1", unread1)
	}
	if len(items1) != 1 {
		t.Fatalf("user1 items length = %d, want 1", len(items1))
	}
	if items1[0]["read"] != false {
		t.Fatalf("item read = %v, want false", items1[0]["read"])
	}

	// User 2 sees nothing.
	unread2, items2 := notifTestGetNotifications(t, env, token2)
	if unread2 != 0 || len(items2) != 0 {
		t.Fatalf("user2 unread %d items %v, want 0 empty", unread2, items2)
	}

	// Mark all read for user 1.
	rec = notifTestRead(t, env, token1)
	if rec.Code != http.StatusOK {
		t.Fatalf("read status %d body %s", rec.Code, rec.Body.String())
	}
	unread1, items1 = notifTestGetNotifications(t, env, token1)
	if unread1 != 0 {
		t.Fatalf("after read unread = %d, want 0", unread1)
	}
	if len(items1) != 1 || items1[0]["read"] != true {
		t.Fatalf("after read item = %v, want read true", items1[0])
	}
}

func TestNotificationsDuplicateWebhookDoesNotAddOrPushTwice(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)

	// First webhook.
	body := map[string]any{
		"order_id": 11, "order_number": "1002", "user_id": 1,
		"type": "cancelled", "total_minor": 0,
		"tracking_provider": "", "tracking_number": "",
	}
	rec := notifTestWebhook(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("first webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// Open websocket for user 1 before second duplicate.
	ticket := notifTestWebsocketTicket(t, env, token1)
	conn := notifTestDialWS(t, env, ticket)
	defer conn.Close(websocket.StatusNormalClosure, "done")

	// Second duplicate webhook should not push.
	rec = notifTestWebhook(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("duplicate webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// Wait a short time and ensure no message arrives.
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	_, _, err := conn.Read(ctx)
	if err == nil {
		t.Fatalf("received unexpected websocket message")
	}
	// Also check list still has one item.
	unread, items := notifTestGetNotifications(t, env, token1)
	if unread != 1 || len(items) != 1 {
		t.Fatalf("unread %d items len %d, want 1 and 1", unread, len(items))
	}
}

func TestNotificationsWebsocketReceivesOwnEventOnly(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	// Get tickets for both users.
	ticket1 := notifTestWebsocketTicket(t, env, token1)
	ticket2 := notifTestWebsocketTicket(t, env, token2)

	conn1 := notifTestDialWS(t, env, ticket1)
	defer conn1.Close(websocket.StatusNormalClosure, "done")
	conn2 := notifTestDialWS(t, env, ticket2)
	defer conn2.Close(websocket.StatusNormalClosure, "done")

	// Send webhook for user 1.
	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 12, "order_number": "1003", "user_id": 1,
		"type": "refunded", "total_minor": 250,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// conn1 should receive a notification message.
	msg1 := notifTestReadWSMessage(t, conn1, 5*time.Second)
	if msg1["type"] != "notification" {
		t.Fatalf("conn1 message type = %v, want notification", msg1["type"])
	}
	data1 := msg1["data"].(map[string]any)
	if data1["orderId"].(float64) != 12 || data1["type"] != "refunded" {
		t.Fatalf("conn1 data = %v", data1)
	}

	// conn2 should not receive anything within short time.
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	_, _, err := conn2.Read(ctx)
	if err == nil {
		t.Fatalf("conn2 received unexpected message")
	}
}

func TestNotificationsTicketSingleUse(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	ticket := notifTestWebsocketTicket(t, env, token)

	// First use succeeds.
	conn1 := notifTestDialWS(t, env, ticket)
	defer conn1.Close(websocket.StatusNormalClosure, "done")

	// Second use with same ticket should fail.
	srv := httptest.NewServer(env.mux)
	defer srv.Close()
	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws/notifications"
	_, _, err := websocket.Dial(context.Background(), wsURL, nil)
	if err != nil {
		t.Fatalf("dial second: %v", err)
	}
	// We cannot send auth with same ticket because we didn't capture conn, but we can directly test consume.
	// Instead, call consume directly on ticketStore.
	uid, ok := env.srv.notify.tickets.consume(ticket)
	if ok {
		t.Fatalf("ticket consumed second time, uid = %d", uid)
	}
}

func TestNotificationsNoSessionToken(t *testing.T) {
	env := newNotifTestEnv(t)
	rec := doJSON(t, env.mux, http.MethodGet, "/api/notifications", nil, nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}
}

func TestNotificationsMarkOneRead(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	// Add notifications for both users.
	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 30, "order_number": "3001", "user_id": 1,
		"type": "payment_success", "total_minor": 100,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook user1 status %d body %s", rec.Code, rec.Body.String())
	}
	rec = notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 31, "order_number": "3002", "user_id": 2,
		"type": "shipped", "total_minor": 200,
		"tracking_provider": "UPS", "tracking_number": "1Z111",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook user2 status %d body %s", rec.Code, rec.Body.String())
	}

	// Get user1 notifications, find id.
	_, items1 := notifTestGetNotifications(t, env, token1)
	if len(items1) != 1 {
		t.Fatalf("user1 items len = %d, want 1", len(items1))
	}
	id := int64(items1[0]["id"].(float64))

	// Mark that one read.
	rec = notifTestMarkOneRead(t, env, token1, id)
	if rec.Code != http.StatusOK {
		t.Fatalf("mark one read status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Unread int              `json:"unread"`
		Items  []map[string]any `json:"items"`
	}
	decodeJSON(t, rec, &resp)
	if resp.Unread != 0 {
		t.Fatalf("after mark one read unread = %d, want 0", resp.Unread)
	}
	if len(resp.Items) != 1 || resp.Items[0]["read"] != true {
		t.Fatalf("after mark one read item = %v, want read true", resp.Items)
	}

	// Ensure user2 notification still unread.
	unread2, items2 := notifTestGetNotifications(t, env, token2)
	if unread2 != 1 || len(items2) != 1 {
		t.Fatalf("user2 after user1 mark read: unread %d items %v, want 1 and 1", unread2, items2)
	}
	if items2[0]["read"] != false {
		t.Fatalf("user2 item read = %v, want false", items2[0]["read"])
	}
}

func TestNotificationsMarkOneReadInvalidID(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	// Non-numeric id.
	rec := doJSON(t, env.mux, http.MethodPost, "/api/notifications/abc/read", nil, map[string]string{"Session-Token": token})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("non-numeric id status %d body %s", rec.Code, rec.Body.String())
	}

	// Zero id.
	rec = doJSON(t, env.mux, http.MethodPost, "/api/notifications/0/read", nil, map[string]string{"Session-Token": token})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("zero id status %d body %s", rec.Code, rec.Body.String())
	}

	// Negative id.
	rec = doJSON(t, env.mux, http.MethodPost, "/api/notifications/-5/read", nil, map[string]string{"Session-Token": token})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("negative id status %d body %s", rec.Code, rec.Body.String())
	}
}

func TestNotificationsMarkOneReadNoSession(t *testing.T) {
	env := newNotifTestEnv(t)
	rec := doJSON(t, env.mux, http.MethodPost, "/api/notifications/1/read", nil, nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}
}

func TestNotificationsProcessingTypeAndLaterPaymentSuccess(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	// Send processing webhook.
	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 40, "order_number": "4001", "user_id": 1,
		"type": "processing", "total_minor": 300,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("processing webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// Check it is listed.
	unread, items := notifTestGetNotifications(t, env, token)
	if unread != 1 || len(items) != 1 {
		t.Fatalf("after processing: unread %d items len %d, want 1 and 1", unread, len(items))
	}
	if items[0]["type"] != "processing" {
		t.Fatalf("first item type = %v, want processing", items[0]["type"])
	}

	// Send payment_success for same order.
	rec = notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 40, "order_number": "4001", "user_id": 1,
		"type": "payment_success", "total_minor": 300,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("payment_success webhook status %d body %s", rec.Code, rec.Body.String())
	}

	// Check both notifications exist.
	unread, items = notifTestGetNotifications(t, env, token)
	if unread != 2 || len(items) != 2 {
		t.Fatalf("after payment_success: unread %d items len %d, want 2 and 2", unread, len(items))
	}

	// Verify types present.
	var hasProcessing, hasPaymentSuccess bool
	for _, item := range items {
		switch item["type"] {
		case "processing":
			hasProcessing = true
		case "payment_success":
			hasPaymentSuccess = true
		}
	}
	if !hasProcessing || !hasPaymentSuccess {
		t.Fatalf("items do not contain both processing and payment_success: %v", items)
	}
}
