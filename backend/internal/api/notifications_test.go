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

func notifTestAnnounce(t *testing.T, env *notifTestEnv, secret string, body map[string]any) *httptest.ResponseRecorder {
	t.Helper()
	headers := map[string]string{}
	if secret != "" {
		headers["X-REA-Secret"] = secret
	}
	return doJSON(t, env.mux, http.MethodPost, "/api/notifications/announce", body, headers)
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

func TestNotificationsAnnounceSecret(t *testing.T) {
	env := newNotifTestEnv(t)
	body := map[string]any{
		"audience": "user", "user_id": 1, "type": "system_update", "title": "Hello",
	}

	rec := notifTestAnnounce(t, env, "", body)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("missing secret status %d body %s", rec.Code, rec.Body.String())
	}

	rec = notifTestAnnounce(t, env, "wrong", body)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("wrong secret status %d body %s", rec.Code, rec.Body.String())
	}
}

func TestNotificationsAnnounceValidation(t *testing.T) {
	env := newNotifTestEnv(t)
	base := func() map[string]any {
		return map[string]any{
			"audience": "user",
			"user_id":  int64(1),
			"type":     "system_update",
			"title":    "Hello",
		}
	}
	with := func(key string, value any) map[string]any {
		b := base()
		b[key] = value
		return b
	}
	severityOnCampaign := base()
	severityOnCampaign["type"] = "campaign_new"
	severityOnCampaign["severity"] = "info"

	cases := []struct {
		name string
		body map[string]any
	}{
		{"bad audience", with("audience", "everyone")},
		{"all with user id", with("audience", "all")},
		{"user without user_id", with("user_id", int64(0))},
		{"unknown type", with("type", "unknown")},
		{"empty title", with("title", "   ")},
		{"title over 120 runes", with("title", strings.Repeat("é", 121))},
		{"href protocol relative", with("href", "//evil.com")},
		{"href absolute", with("href", "https://x.com")},
		{"coupon code on non coupon", with("coupon_code", "SAVE10")},
		{"severity on campaign", severityOnCampaign},
		{"campaign_ending without expires_at", with("type", "campaign_ending")},
		{"bad expires_at", with("expires_at", "not-a-time")},
		{"unknown field", with("extra", true)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := notifTestAnnounce(t, env, env.secret, tc.body)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
			}
		})
	}
}

func TestNotificationsAnnounceUserOnlyAndFields(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "user", "user_id": 1, "type": "coupon",
		"title": "Coupon", "body": "Save now", "href": "/coupons",
		"coupon_code": "SAVE10", "expires_at": "2030-01-02T03:04:05Z",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("coupon announce status %d body %s", rec.Code, rec.Body.String())
	}

	rec = notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "user", "user_id": 1, "type": "system_maintenance",
		"title": "Maintenance", "body": "Later", "href": "/status",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("system announce status %d body %s", rec.Code, rec.Body.String())
	}

	unread1, items1 := notifTestGetNotifications(t, env, token1)
	if unread1 != 2 || len(items1) != 2 {
		t.Fatalf("user1 unread %d items len %d, want 2 and 2", unread1, len(items1))
	}
	unread2, items2 := notifTestGetNotifications(t, env, token2)
	if unread2 != 0 || len(items2) != 0 {
		t.Fatalf("user2 unread %d items %v, want 0 empty", unread2, items2)
	}

	var couponItem, systemItem map[string]any
	for _, item := range items1 {
		switch item["type"] {
		case "coupon":
			couponItem = item
		case "system_maintenance":
			systemItem = item
		}
	}
	if couponItem == nil || systemItem == nil {
		t.Fatalf("missing announcement items: %v", items1)
	}
	if _, ok := couponItem["orderId"]; ok {
		t.Fatalf("coupon item has orderId: %v", couponItem)
	}
	if _, ok := systemItem["orderId"]; ok {
		t.Fatalf("system item has orderId: %v", systemItem)
	}
	if couponItem["title"] != "Coupon" || couponItem["body"] != "Save now" || couponItem["href"] != "/coupons" {
		t.Fatalf("coupon item fields = %v", couponItem)
	}
	if couponItem["couponCode"] != "SAVE10" {
		t.Fatalf("couponCode = %v, want SAVE10", couponItem["couponCode"])
	}
	if couponItem["expiresAt"] != "2030-01-02T03:04:05Z" {
		t.Fatalf("expiresAt = %v", couponItem["expiresAt"])
	}
	if systemItem["title"] != "Maintenance" || systemItem["body"] != "Later" || systemItem["href"] != "/status" {
		t.Fatalf("system item fields = %v", systemItem)
	}
	if systemItem["severity"] != "info" {
		t.Fatalf("severity = %v, want info", systemItem["severity"])
	}
}

func TestNotificationsAnnounceAllAudience(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	for _, userID := range []int64{1, 2} {
		rec := notifTestWebhook(t, env, env.secret, map[string]any{
			"order_id": 100 + userID, "order_number": fmt.Sprintf("%d", 2000+userID), "user_id": userID,
			"type": "payment_success", "total_minor": 100,
			"tracking_provider": "", "tracking_number": "",
		})
		if rec.Code != http.StatusOK {
			t.Fatalf("webhook user %d status %d body %s", userID, rec.Code, rec.Body.String())
		}
	}

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "all", "type": "system_update", "title": "All users",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce all status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		OK             bool  `json:"ok"`
		AnnouncementID int64 `json:"announcementId"`
		Delivered      int   `json:"delivered"`
		Created        bool  `json:"created"`
	}
	decodeJSON(t, rec, &resp)
	if !resp.OK || resp.AnnouncementID <= 0 || resp.Delivered != 2 || !resp.Created {
		t.Fatalf("announce all response = %+v", resp)
	}

	for _, token := range []string{token1, token2} {
		_, items := notifTestGetNotifications(t, env, token)
		if len(items) != 2 {
			t.Fatalf("items len = %d, want 2", len(items))
		}
		found := false
		for _, item := range items {
			if item["type"] == "system_update" && item["title"] == "All users" {
				found = true
			}
		}
		if !found {
			t.Fatalf("announcement not found in %v", items)
		}
	}
}

func TestNotificationsAnnounceIdempotency(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)
	body := map[string]any{
		"audience": "user", "user_id": 1, "type": "system_update", "title": "Once",
		"idempotency_key": "key-1",
	}

	rec := notifTestAnnounce(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("first announce status %d body %s", rec.Code, rec.Body.String())
	}
	var first struct {
		AnnouncementID int64 `json:"announcementId"`
		Delivered      int   `json:"delivered"`
		Created        bool  `json:"created"`
	}
	decodeJSON(t, rec, &first)
	if !first.Created || first.Delivered != 1 {
		t.Fatalf("first response = %+v", first)
	}

	rec = notifTestAnnounce(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("second announce status %d body %s", rec.Code, rec.Body.String())
	}
	var second struct {
		AnnouncementID int64 `json:"announcementId"`
		Delivered      int   `json:"delivered"`
		Created        bool  `json:"created"`
	}
	decodeJSON(t, rec, &second)
	if second.Created || second.Delivered != 0 || second.AnnouncementID != first.AnnouncementID {
		t.Fatalf("second response = %+v", second)
	}

	_, items := notifTestGetNotifications(t, env, token)
	if len(items) != 1 {
		t.Fatalf("items len = %d, want 1", len(items))
	}
}

func TestNotificationsAnnounceAndOrderTogether(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "user", "user_id": 1, "type": "system_update", "title": "Notice",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce status %d body %s", rec.Code, rec.Body.String())
	}
	rec = notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 77, "order_number": "7700", "user_id": 1,
		"type": "shipped", "total_minor": 100,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook status %d body %s", rec.Code, rec.Body.String())
	}

	_, items := notifTestGetNotifications(t, env, token)
	if len(items) != 2 {
		t.Fatalf("items len = %d, want 2", len(items))
	}
	var announcementItem, orderItem map[string]any
	for _, item := range items {
		switch item["type"] {
		case "system_update":
			announcementItem = item
		case "shipped":
			orderItem = item
		}
	}
	if announcementItem == nil || orderItem == nil {
		t.Fatalf("missing items: %v", items)
	}
	announcementID := int64(announcementItem["id"].(float64))
	orderID := int64(orderItem["id"].(float64))
	if orderID <= announcementID {
		t.Fatalf("ids not increasing: announcement %d order %d", announcementID, orderID)
	}
}

func TestNotificationsAnnounceWebsocketReceivesEvent(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	ticket := notifTestWebsocketTicket(t, env, token)
	conn := notifTestDialWS(t, env, ticket)
	defer conn.Close(websocket.StatusNormalClosure, "done")

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "user", "user_id": 1, "type": "system_update", "title": "Socket title",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce status %d body %s", rec.Code, rec.Body.String())
	}

	msg := notifTestReadWSMessage(t, conn, 5*time.Second)
	if msg["type"] != "notification" {
		t.Fatalf("message type = %v, want notification", msg["type"])
	}
	data, ok := msg["data"].(map[string]any)
	if !ok {
		t.Fatalf("message data = %v", msg["data"])
	}
	if data["title"] != "Socket title" {
		t.Fatalf("data title = %v, want Socket title", data["title"])
	}
	if _, ok := data["orderId"]; ok {
		t.Fatalf("announcement data has orderId: %v", data)
	}
}

func TestNotificationsAnnounceMarkOneRead(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "user", "user_id": 1, "type": "system_update", "title": "Mark me",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce status %d body %s", rec.Code, rec.Body.String())
	}

	_, items := notifTestGetNotifications(t, env, token)
	if len(items) != 1 {
		t.Fatalf("items len = %d, want 1", len(items))
	}
	id := int64(items[0]["id"].(float64))

	rec = notifTestMarkOneRead(t, env, token, id)
	if rec.Code != http.StatusOK {
		t.Fatalf("mark one read status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Unread int              `json:"unread"`
		Items  []map[string]any `json:"items"`
	}
	decodeJSON(t, rec, &resp)
	if resp.Unread != 0 || len(resp.Items) != 1 || resp.Items[0]["read"] != true {
		t.Fatalf("after mark one read response = %+v", resp)
	}
}

func TestNotificationsOrderJSONKeepsOldKeys(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 1)

	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 99, "order_number": "9900", "user_id": 1,
		"type": "shipped", "total_minor": 1234,
		"tracking_provider": "UPS", "tracking_number": "1Z999",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook status %d body %s", rec.Code, rec.Body.String())
	}

	_, items := notifTestGetNotifications(t, env, token)
	if len(items) != 1 {
		t.Fatalf("items len = %d, want 1", len(items))
	}
	item := items[0]
	required := []string{
		"id", "orderId", "orderNumber", "type", "totalMinor",
		"trackingProvider", "trackingNumber", "createdAt", "read",
	}
	for _, key := range required {
		if _, ok := item[key]; !ok {
			t.Fatalf("missing key %q in %v", key, item)
		}
	}
	if len(item) != len(required) {
		t.Fatalf("item keys len = %d, want %d: %v", len(item), len(required), item)
	}
}

func TestNotificationsAnnounceUsersAudienceExactDelivery(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)
	token3 := env.token(t, 3)

	rec := notifTestWebhook(t, env, env.secret, map[string]any{
		"order_id": 501, "order_number": "5001", "user_id": 1,
		"type": "payment_success", "total_minor": 100,
		"tracking_provider": "", "tracking_number": "",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("webhook status %d body %s", rec.Code, rec.Body.String())
	}

	rec = notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "users",
		"user_ids": []int64{1, 2},
		"type":     "system_update",
		"title":    "Selected users",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce users status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Delivered int  `json:"delivered"`
		Created   bool `json:"created"`
	}
	decodeJSON(t, rec, &resp)
	if resp.Delivered != 2 || !resp.Created {
		t.Fatalf("announce users response = %+v", resp)
	}

	unread1, items1 := notifTestGetNotifications(t, env, token1)
	if unread1 != 2 || len(items1) != 2 {
		t.Fatalf("user1 unread %d items len %d, want 2 and 2", unread1, len(items1))
	}
	found1 := false
	for _, item := range items1 {
		if item["title"] == "Selected users" {
			found1 = true
		}
	}
	if !found1 {
		t.Fatalf("user1 missing announcement: %v", items1)
	}

	unread2, items2 := notifTestGetNotifications(t, env, token2)
	if unread2 != 1 || len(items2) != 1 || items2[0]["title"] != "Selected users" {
		t.Fatalf("user2 unread %d items %v, want one announcement", unread2, items2)
	}

	unread3, items3 := notifTestGetNotifications(t, env, token3)
	if unread3 != 0 || len(items3) != 0 {
		t.Fatalf("user3 unread %d items %v, want 0 empty", unread3, items3)
	}
}

func TestNotificationsAnnounceUsersAudienceValidation(t *testing.T) {
	env := newNotifTestEnv(t)
	base := func() map[string]any {
		return map[string]any{
			"audience": "users",
			"type":     "system_update",
			"title":    "Hello",
		}
	}

	empty := base()
	empty["user_ids"] = []int64{}

	missing := base()

	tooManyIDs := make([]int64, 5001)
	for i := range tooManyIDs {
		tooManyIDs[i] = int64(i + 1)
	}
	tooMany := base()
	tooMany["user_ids"] = tooManyIDs

	zeroID := base()
	zeroID["user_ids"] = []int64{1, 0, 2}

	negativeID := base()
	negativeID["user_ids"] = []int64{1, -1}

	allWithUserIDs := base()
	allWithUserIDs["audience"] = "all"
	allWithUserIDs["user_ids"] = []int64{1}

	userWithUserIDs := base()
	userWithUserIDs["audience"] = "user"
	userWithUserIDs["user_id"] = int64(1)
	userWithUserIDs["user_ids"] = []int64{1}

	usersWithUserID := base()
	usersWithUserID["user_id"] = int64(1)
	usersWithUserID["user_ids"] = []int64{1}

	cases := []struct {
		name string
		body map[string]any
	}{
		{"empty user_ids", empty},
		{"missing user_ids", missing},
		{"more than 5000 ids", tooMany},
		{"zero id", zeroID},
		{"negative id", negativeID},
		{"all with user_ids", allWithUserIDs},
		{"user with user_ids", userWithUserIDs},
		{"users with user_id", usersWithUserID},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := notifTestAnnounce(t, env, env.secret, tc.body)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
			}
		})
	}
}

func TestNotificationsAnnounceUsersDuplicatesDeliverOnce(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	token2 := env.token(t, 2)

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "users",
		"user_ids": []int64{2, 1, 2, 1, 2},
		"type":     "system_update",
		"title":    "Unique delivery",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce users status %d body %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Delivered int  `json:"delivered"`
		Created   bool `json:"created"`
	}
	decodeJSON(t, rec, &resp)
	if resp.Delivered != 2 || !resp.Created {
		t.Fatalf("announce users response = %+v", resp)
	}

	unread1, items1 := notifTestGetNotifications(t, env, token1)
	if unread1 != 1 || len(items1) != 1 {
		t.Fatalf("user1 unread %d items len %d, want 1 and 1", unread1, len(items1))
	}
	unread2, items2 := notifTestGetNotifications(t, env, token2)
	if unread2 != 1 || len(items2) != 1 {
		t.Fatalf("user2 unread %d items len %d, want 1 and 1", unread2, len(items2))
	}
}

func TestNotificationsAnnounceUsersIdempotency(t *testing.T) {
	env := newNotifTestEnv(t)
	token1 := env.token(t, 1)
	body := map[string]any{
		"audience":        "users",
		"user_ids":        []int64{1, 2},
		"type":            "system_update",
		"title":           "Once for users",
		"idempotency_key": "users-key-1",
	}

	rec := notifTestAnnounce(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("first announce users status %d body %s", rec.Code, rec.Body.String())
	}
	var first struct {
		AnnouncementID int64 `json:"announcementId"`
		Delivered      int   `json:"delivered"`
		Created        bool  `json:"created"`
	}
	decodeJSON(t, rec, &first)
	if !first.Created || first.Delivered != 2 {
		t.Fatalf("first response = %+v", first)
	}

	rec = notifTestAnnounce(t, env, env.secret, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("second announce users status %d body %s", rec.Code, rec.Body.String())
	}
	var second struct {
		AnnouncementID int64 `json:"announcementId"`
		Delivered      int   `json:"delivered"`
		Created        bool  `json:"created"`
	}
	decodeJSON(t, rec, &second)
	if second.Created || second.Delivered != 0 || second.AnnouncementID != first.AnnouncementID {
		t.Fatalf("second response = %+v", second)
	}

	_, items := notifTestGetNotifications(t, env, token1)
	if len(items) != 1 {
		t.Fatalf("items len = %d, want 1", len(items))
	}
}

func TestNotificationsAnnounceUsersWebsocketReceivesEvent(t *testing.T) {
	env := newNotifTestEnv(t)
	token := env.token(t, 2)

	ticket := notifTestWebsocketTicket(t, env, token)
	conn := notifTestDialWS(t, env, ticket)
	defer conn.Close(websocket.StatusNormalClosure, "done")

	rec := notifTestAnnounce(t, env, env.secret, map[string]any{
		"audience": "users",
		"user_ids": []int64{1, 2},
		"type":     "system_update",
		"title":    "Users socket title",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("announce users status %d body %s", rec.Code, rec.Body.String())
	}

	msg := notifTestReadWSMessage(t, conn, 5*time.Second)
	if msg["type"] != "notification" {
		t.Fatalf("message type = %v, want notification", msg["type"])
	}
	data, ok := msg["data"].(map[string]any)
	if !ok {
		t.Fatalf("message data = %v", msg["data"])
	}
	if data["title"] != "Users socket title" {
		t.Fatalf("data title = %v, want Users socket title", data["title"])
	}
	if _, ok := data["orderId"]; ok {
		t.Fatalf("announcement data has orderId: %v", data)
	}
}
