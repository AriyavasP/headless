// Package api is the HTTP surface of the backend.
package api

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"headless/backend/internal/account"
	"headless/backend/internal/checkoutguard"
	"headless/backend/internal/collected"
	"headless/backend/internal/ratelimit"
	"headless/backend/internal/searchmiss"
	"headless/backend/internal/wishlist"
	"headless/backend/internal/woo"
)

// Fetcher is what the handlers need from the upstream.
type Fetcher interface {
	Get(ctx context.Context, path string, q url.Values) (woo.Result, error)
}

type Server struct {
	up            Fetcher
	apiKey        string
	log           *slog.Logger
	checks        []Check
	cart          Carter
	couponLimiter *ratelimit.Limiter
	authDeps      *AuthDeps
	wishlist      wishlist.Store
	collected     collected.Store
	account       account.Client
	wooBaseURL    string
	omise         *OmiseDeps

	searchMisses searchmiss.Recorder

	checkoutGuard checkoutguard.Guard
	guestOTP      *guestOTPState
	paySocket     *paymentSocket
	notify        *notifications

	checkoutSecret string
}

// Check is a dependency probe for /readyz. A failing critical check makes the service
// not ready; a failing non-critical one is reported as degraded and still serves traffic.
type Check struct {
	Name     string
	Critical bool
	Fn       func(ctx context.Context) error
}

// WithChecks registers dependency probes for /readyz.
func (s *Server) WithChecks(c ...Check) *Server {
	s.checks = append(s.checks, c...)
	return s
}

// WithWooBaseURL sets the WooCommerce site root, used to decide which redirect URLs are safe to hand to the browser.
func (s *Server) WithWooBaseURL(u string) *Server { s.wooBaseURL = strings.TrimRight(u, "/"); return s }

// WithOmise enables Omise payments using the provided dependencies.
func (s *Server) WithOmise(d OmiseDeps) *Server {
	s.omise = &d
	return s
}

func New(up Fetcher, apiKey string, log *slog.Logger) *Server {
	return &Server{up: up, apiKey: apiKey, log: log}
}

type taxonomy struct {
	ID   int    `json:"id"`
	Slug string `json:"slug"`
}

var allowedOrderBy = map[string]bool{
	"date": true, "price": true, "popularity": true, "rating": true, "title": true, "menu_order": true,
}

var (
	errNotFound   = errors.New("not found")
	categoryQuery = url.Values{"per_page": {"100"}}
)

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("GET /readyz", s.readyz)
	mux.HandleFunc("GET /api/products", s.listProducts)
	mux.HandleFunc("GET /api/search/misses", s.listSearchMisses)
	mux.HandleFunc("GET /api/products/{slug}", s.getProduct)
	mux.HandleFunc("GET /api/best-sellers", s.bestSellers)
	mux.HandleFunc("GET /api/categories", s.listCategories)
	mux.HandleFunc("GET /api/brands", s.listBrands)
	mux.HandleFunc("GET /api/posts", s.listPosts)
	mux.HandleFunc("GET /api/posts/{slug}", s.getPost)
	mux.HandleFunc("GET /api/coupons", s.listCoupons)
	mux.HandleFunc("GET /api/settings", s.getSettings)
	mux.HandleFunc("GET /api/categories/{slug}", s.getCategory)
	s.cartRoutes(mux)
	s.checkoutRoutes(mux)
	if s.omise != nil {
		s.omiseRoutes(mux)
	}
	s.paymentSocketRoutes(mux)
	s.notificationRoutes(mux)
	s.authRoutes(mux)
	s.wishlistRoutes(mux)
	s.collectedRoutes(mux)
	s.accountRoutes(mux)
	return s.accessLog(s.auth(mux))
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

// Unwrap lets http.ResponseController reach the real writer (write deadlines, WebSocket hijacking).
func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

// accessLog tags every request with an id (taken from X-Request-Id or generated) and logs it.
func (s *Server) accessLog(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.Header.Get("X-Request-Id")
		if id == "" {
			b := make([]byte, 8)
			rand.Read(b)
			id = hex.EncodeToString(b)
		}
		w.Header().Set("X-Request-Id", id)
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		start := time.Now()
		next.ServeHTTP(sw, r)
		if r.URL.Path != "/healthz" && r.URL.Path != "/readyz" {
			s.log.Info("request", "id", id, "method", r.Method, "path", r.URL.Path, "query", r.URL.RawQuery,
				"status", sw.status, "ms", time.Since(start).Milliseconds())
		}
	})
}

func (s *Server) auth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.apiKey != "" && r.URL.Path != "/healthz" && r.URL.Path != "/readyz" && r.URL.Path != "/api/omise/webhook" && !publicNotificationPath(r.URL.Path) && r.URL.Path != "/ws/payment" {
			got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			if subtle.ConstantTimeCompare([]byte(got), []byte(s.apiKey)) != 1 {
				writeError(w, http.StatusUnauthorized, "unauthorized")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// readyz reports dependency health without leaking error details.
func (s *Server) readyz(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	status, ready := map[string]string{}, true
	for _, c := range s.checks {
		if err := c.Fn(ctx); err != nil {
			s.log.Warn("readiness check failed", "check", c.Name, "err", err)
			if c.Critical {
				status[c.Name], ready = "down", false
			} else {
				status[c.Name] = "degraded"
			}
			continue
		}
		status[c.Name] = "ok"
	}
	code := http.StatusOK
	if !ready {
		code = http.StatusServiceUnavailable
	}
	writeJSON(w, code, status)
}

// GET /api/products?category=<slug>&brand=<slug>&page=1&per_page=12&orderby=date&order=desc
func (s *Server) listProducts(w http.ResponseWriter, r *http.Request) {
	in := r.URL.Query()
	q := url.Values{}
	q.Set("page", strconv.Itoa(intParam(in.Get("page"), 1, 1, 10000)))
	q.Set("per_page", strconv.Itoa(intParam(in.Get("per_page"), 12, 1, 100)))
	if search := strings.TrimSpace(in.Get("search")); search != "" {
		if rs := []rune(search); len(rs) > 100 {
			search = string(rs[:100])
		}
		q.Set("search", search)
	}
	if include := in.Get("include"); include != "" {
		parts := strings.Split(include, ",")
		if len(parts) > 50 {
			parts = parts[:50]
		}
		ids := make([]string, 0, len(parts))
		for _, id := range parts {
			id = strings.TrimSpace(id)
			if id == "" {
				continue
			}
			valid := true
			for _, ch := range id {
				if ch < '0' || ch > '9' {
					valid = false
					break
				}
			}
			if valid {
				ids = append(ids, id)
			}
		}
		if len(ids) > 0 {
			q.Set("include", strings.Join(ids, ","))
		}
	}
	switch ob := in.Get("orderby"); ob {
	case "price-desc":
		q.Set("orderby", "price")
		q.Set("order", "desc")
	case "date-asc":
		q.Set("orderby", "date")
		q.Set("order", "asc")
	case "popularity":
		q.Set("orderby", "popularity")
		q.Set("order", "desc")
	case "price":
		q.Set("orderby", "price")
		q.Set("order", "asc")
	case "date":
		q.Set("orderby", "date")
		q.Set("order", "desc")
	default:
		if allowedOrderBy[ob] {
			q.Set("orderby", ob)
			if in.Get("order") == "asc" {
				q.Set("order", "asc")
			} else {
				q.Set("order", "desc")
			}
		} else {
			// Store order, like the mock: WooCommerce's own default is newest first, which reshuffles on every edit.
			q.Set("orderby", "menu_order")
			q.Set("order", "asc")
		}
	}
	for _, p := range []string{"min_price", "max_price"} {
		if v := strings.TrimSpace(in.Get(p)); v != "" && len(v) <= 7 {
			digits := true
			for _, ch := range v {
				if ch < '0' || ch > '9' {
					digits = false
					break
				}
			}
			if digits {
				q.Set(p, v)
			}
		}
	}
	switch g := in.Get("group"); g {
	case "sale":
		q.Set("on_sale", "true")
	case "featured":
		q.Set("featured", "true")
	case "best_sellers":
		q.Set("orderby", "popularity")
		q.Set("order", "desc")
	case "new":
		q.Set("orderby", "date")
		q.Set("order", "desc")
	}
	for param, path := range map[string]string{"category": "/products/categories", "brand": "/products/brands"} {
		raw := in.Get(param)
		if raw == "" {
			continue
		}
		ids, err := s.resolveSlugs(r.Context(), path, raw)
		if err != nil {
			s.upstreamError(w, err)
			return
		}
		if len(ids) == 0 {
			writePage(w, woo.Result{Body: []byte("[]")}) // unknown category or brand: empty listing
			return
		}
		q.Set(param, strings.Join(ids, ","))
	}
	if in.Get("category") == "" && in.Get("include") == "" {
		s.excludeRedeem(r.Context(), q)
	}
	s.excludeGifts(r.Context(), q)
	if s.listProductsSynonymOrMiss(w, r, q, in) {
		return
	}
	s.page(w, r, "/products", q)
}

// excludeRedeem keeps redeem-only products out of general listings (they are sold through the cart
// redeem section, not the catalogue). WooCommerce cannot exclude a category, so it lists every other one.
// Best effort: if the categories cannot be read the listing is left as it is.
func (s *Server) excludeRedeem(ctx context.Context, q url.Values) {
	res, err := s.up.Get(ctx, "/products/categories", categoryQuery)
	if err != nil {
		return
	}
	var items []taxonomy
	if err := json.Unmarshal(res.Body, &items); err != nil {
		return
	}
	ids := make([]string, 0, len(items))
	found := false
	for _, t := range items {
		if t.Slug == "redeem" {
			found = true
			continue
		}
		ids = append(ids, strconv.Itoa(t.ID))
	}
	if found && len(ids) > 0 {
		q.Set("category", strings.Join(ids, ","))
	}
}

func (s *Server) resolveSlugs(ctx context.Context, path, raw string) ([]string, error) {
	parts := strings.Split(raw, ",")
	if len(parts) > 10 {
		parts = parts[:10]
	}
	ids := make([]string, 0, len(parts))
	for _, slug := range parts {
		slug = strings.TrimSpace(slug)
		if slug == "" {
			continue
		}
		t, err := s.findBySlug(ctx, path, slug)
		if errors.Is(err, errNotFound) {
			continue
		}
		if err != nil {
			return nil, err
		}
		ids = append(ids, strconv.Itoa(t.ID))
	}
	return ids, nil
}

func (s *Server) bestSellers(w http.ResponseWriter, r *http.Request) {
	q := url.Values{}
	q.Set("orderby", "popularity")
	q.Set("order", "desc")
	q.Set("per_page", strconv.Itoa(intParam(r.URL.Query().Get("limit"), 10, 1, 100)))
	s.excludeRedeem(r.Context(), q)
	s.excludeGifts(r.Context(), q)
	s.page(w, r, "/products", q)
}

func (s *Server) getProduct(w http.ResponseWriter, r *http.Request) {
	if s.serveEncodedSlugProduct(w, r) {
		return
	}
	q := url.Values{"slug": {r.PathValue("slug")}, "per_page": {"1"}}
	res, err := s.up.Get(r.Context(), "/products", q)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	var items []json.RawMessage
	if err := json.Unmarshal(res.Body, &items); err != nil {
		s.upstreamError(w, err)
		return
	}
	if len(items) == 0 || hiddenProduct(items[0]) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	writeJSON(w, http.StatusOK, items[0])
}

// CouponsPath is the rea-auth plugin route that lists the coupons the shop offers every visitor.
const CouponsPath = "/wp-json/rea/v1/coupons"

// listCoupons returns {items:[...]} from the WordPress plugin. A site without the plugin answers 404,
// which means "no coupons", not an error, so the storefront simply hides the section.
func (s *Server) listCoupons(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), CouponsPath, url.Values{})
	if err != nil {
		if strings.Contains(err.Error(), "status 404") {
			writeJSON(w, http.StatusOK, map[string]any{"items": []any{}})
			return
		}
		s.upstreamError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, json.RawMessage(res.Body))
}

// SettingsPath is the rea-auth plugin route with the shop settings the storefront follows (e.g. the redeem threshold).
const SettingsPath = "/wp-json/rea/v1/settings"

// getSettings passes the plugin's settings through (cached like every upstream read). A site without the plugin
// answers 404, which means "use the defaults", so the storefront gets an empty object.
func (s *Server) getSettings(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), SettingsPath, url.Values{})
	if err != nil {
		if strings.Contains(err.Error(), "status 404") {
			writeJSON(w, http.StatusOK, map[string]any{})
			return
		}
		s.upstreamError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, json.RawMessage(res.Body))
}

func (s *Server) listCategories(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), "/products/categories", categoryQuery)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res.Body)
}

func (s *Server) listBrands(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), "/products/brands", categoryQuery)
	if err != nil {
		if strings.Contains(err.Error(), "status 404") {
			writeJSON(w, http.StatusOK, []any{})
			return
		}
		s.upstreamError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res.Body)
}

func (s *Server) listPosts(w http.ResponseWriter, r *http.Request) {
	in := r.URL.Query()
	q := url.Values{}
	q.Set("page", strconv.Itoa(intParam(in.Get("page"), 1, 1, 10000)))
	q.Set("per_page", strconv.Itoa(intParam(in.Get("per_page"), 12, 1, 50)))
	q.Set("_embed", "wp:featuredmedia")
	q.Set("_fields", "id,slug,date,title,excerpt,_links,_embedded")
	q.Set("orderby", "date")
	q.Set("order", "desc")
	s.page(w, r, "/wp-json/wp/v2/posts", q)
}

func (s *Server) getPost(w http.ResponseWriter, r *http.Request) {
	q := url.Values{"slug": {r.PathValue("slug")}, "_embed": {"wp:featuredmedia"}, "_fields": {"id,slug,date,title,excerpt,content,_links,_embedded"}}
	res, err := s.up.Get(r.Context(), "/wp-json/wp/v2/posts", q)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	var items []json.RawMessage
	if err := json.Unmarshal(res.Body, &items); err != nil {
		s.upstreamError(w, err)
		return
	}
	if len(items) == 0 {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	writeJSON(w, http.StatusOK, items[0])
}

func (s *Server) getCategory(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), "/products/categories", categoryQuery)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	var items []json.RawMessage
	if err := json.Unmarshal(res.Body, &items); err != nil {
		s.upstreamError(w, err)
		return
	}
	slug := r.PathValue("slug")
	for _, raw := range items {
		var t taxonomy
		if json.Unmarshal(raw, &t) == nil && t.Slug == slug {
			writeJSON(w, http.StatusOK, raw)
			return
		}
	}
	writeError(w, http.StatusNotFound, "category not found")
}

func (s *Server) findBySlug(ctx context.Context, path, slug string) (taxonomy, error) {
	res, err := s.up.Get(ctx, path, categoryQuery)
	if err != nil {
		return taxonomy{}, err
	}
	var items []taxonomy
	if err := json.Unmarshal(res.Body, &items); err != nil {
		return taxonomy{}, err
	}
	for _, t := range items {
		if t.Slug == slug {
			return t, nil
		}
	}
	return taxonomy{}, errNotFound
}

// page forwards a product collection as {items, total, totalPages}.
func (s *Server) page(w http.ResponseWriter, r *http.Request, path string, q url.Values) {
	res, err := s.up.Get(r.Context(), path, q)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	writePage(w, res)
}

func (s *Server) upstreamError(w http.ResponseWriter, err error) {
	s.log.Error("upstream failure", "err", err)
	writeError(w, http.StatusBadGateway, "upstream failure")
}

func writePage(w http.ResponseWriter, res woo.Result) {
	writeJSON(w, http.StatusOK, map[string]any{
		"items":      json.RawMessage(res.Body),
		"total":      res.Total,
		"totalPages": res.TotalPages,
	})
}

func intParam(v string, def, lo, hi int) int {
	n, err := strconv.Atoi(v)
	if err != nil {
		return def
	}
	return min(max(n, lo), hi)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	switch b := v.(type) {
	case []byte:
		w.Write(b)
	case json.RawMessage:
		w.Write(b)
	default:
		json.NewEncoder(w).Encode(v)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// publicNotificationPath lists the notification routes that authenticate themselves (shared secret or ticket).
func publicNotificationPath(path string) bool {
	return path == "/api/notifications/webhook" || path == "/api/notifications/announce" || path == "/ws/notifications"
}
