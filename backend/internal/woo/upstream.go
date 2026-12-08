// Package woo fetches from the WooCommerce Store API with an in-memory TTL cache,
// request coalescing and stale-on-error fallback.
package woo

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"headless/backend/internal/cache"
	"headless/backend/internal/config"
)

// StoreAPI is the Store API path prefix on a WordPress site.
const StoreAPI = "/wp-json/wc/store/v1"

// Result is one upstream response.
type Result struct {
	Body       []byte
	Total      int
	TotalPages int
}

type call struct {
	wg  sync.WaitGroup
	res Result
	err error
}

type Upstream struct {
	base     string
	hc       *http.Client
	ttl      time.Duration
	stale    time.Duration
	store    cache.Store
	mu       sync.Mutex // guards inflight
	inflight map[string]*call
	now      func() time.Time
	// NoCache, when set and true for a request, skips the cache so every call reaches the upstream
	// (the mock uses it to keep its slow category slow).
	NoCache func(path string, q url.Values) bool
}

// New builds an Upstream for cfg.WooBaseURL. A non-nil rt replaces the network transport
// (the mock uses this to serve the Store API in-process). A nil store means an in-memory one.
func New(cfg config.Config, rt http.RoundTripper, store cache.Store) *Upstream {
	if store == nil {
		store = cache.NewMemory(cfg.MaxCacheKeys)
	}
	return &Upstream{
		base:     cfg.WooBaseURL,
		hc:       &http.Client{Timeout: cfg.Timeout, Transport: rt},
		ttl:      cfg.CacheTTL,
		stale:    cfg.StaleTTL,
		store:    store,
		inflight: map[string]*call{},
		now:      time.Now,
	}
}

// Get fetches a Store API path (relative to StoreAPI), or a full /wp-json/... path, with the given query.
func (u *Upstream) Get(ctx context.Context, path string, q url.Values) (Result, error) {
	key := path + "?" + q.Encode() // Encode sorts keys, so equal queries share a key

	if u.NoCache != nil && u.NoCache(path, q) {
		return u.request(ctx, path, q)
	}

	if e, ok := u.store.Get(ctx, key); ok && u.now().Before(e.Fresh) {
		return Result{Body: e.Body, Total: e.Total, TotalPages: e.TotalPages}, nil
	}

	u.mu.Lock()
	if c, ok := u.inflight[key]; ok {
		u.mu.Unlock()
		c.wg.Wait()
		return c.res, c.err
	}
	c := &call{}
	c.wg.Add(1)
	u.inflight[key] = c
	u.mu.Unlock()

	// the fetch is shared by every waiter, so it must not die with one caller's context
	c.res, c.err = u.fetch(context.WithoutCancel(ctx), key, path, q)

	u.mu.Lock()
	delete(u.inflight, key)
	u.mu.Unlock()
	c.wg.Done()
	return c.res, c.err
}

func (u *Upstream) fetch(ctx context.Context, key, path string, q url.Values) (Result, error) {
	res, err := u.request(ctx, path, q)
	now := u.now()
	if err != nil {
		if e, ok := u.store.Get(ctx, key); ok && now.Before(e.Expires) {
			return Result{Body: e.Body, Total: e.Total, TotalPages: e.TotalPages}, nil // stale beats an error page
		}
		return Result{}, err
	}
	u.store.Set(ctx, key, cache.Entry{
		Body: res.Body, Total: res.Total, TotalPages: res.TotalPages,
		Fresh: now.Add(u.ttl), Expires: now.Add(u.ttl + u.stale),
	})
	return res, nil
}

func (u *Upstream) request(ctx context.Context, path string, q url.Values) (Result, error) {
	target := u.base + StoreAPI + path
	if strings.HasPrefix(path, "/wp-json/") {
		target = u.base + path // a non Store API route, e.g. the rea/v1 plugin
	}
	if len(q) > 0 {
		target += "?" + q.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return Result{}, err
	}
	req.Header.Set("Accept", "application/json")
	resp, err := u.hc.Do(req)
	if err != nil {
		return Result{}, fmt.Errorf("upstream: %w", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 16<<20))
	if err != nil {
		return Result{}, fmt.Errorf("upstream: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return Result{}, fmt.Errorf("upstream: status %d", resp.StatusCode)
	}
	// A site without working pretty permalinks answers /wp-json/ with its HTML front page.
	// Fail loudly instead of passing HTML on as if it were data.
	if ct := resp.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		return Result{}, fmt.Errorf("upstream: expected JSON, got %q (check WordPress permalinks)", ct)
	}
	total, _ := strconv.Atoi(resp.Header.Get("X-WP-Total"))
	pages, _ := strconv.Atoi(resp.Header.Get("X-WP-TotalPages"))
	return Result{Body: body, Total: total, TotalPages: pages}, nil
}
