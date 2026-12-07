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
	"sync"
	"time"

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

type entry struct {
	res     Result
	fresh   time.Time // serve without refetching until here
	expires time.Time // serve only as a fallback until here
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
	maxKeys  int
	mu       sync.Mutex
	cache    map[string]entry
	inflight map[string]*call
	now      func() time.Time
}

// New builds an Upstream for cfg.WooBaseURL. A non-nil rt replaces the network transport
// (the mock uses this to serve the Store API in-process).
func New(cfg config.Config, rt http.RoundTripper) *Upstream {
	return &Upstream{
		base:     cfg.WooBaseURL,
		hc:       &http.Client{Timeout: cfg.Timeout, Transport: rt},
		ttl:      cfg.CacheTTL,
		stale:    cfg.StaleTTL,
		maxKeys:  cfg.MaxCacheKeys,
		cache:    map[string]entry{},
		inflight: map[string]*call{},
		now:      time.Now,
	}
}

// Get fetches a Store API path (relative to StoreAPI) with the given query.
func (u *Upstream) Get(ctx context.Context, path string, q url.Values) (Result, error) {
	key := path + "?" + q.Encode() // Encode sorts keys, so equal queries share a key

	u.mu.Lock()
	if e, ok := u.cache[key]; ok && u.now().Before(e.fresh) {
		u.mu.Unlock()
		return e.res, nil
	}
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

	u.mu.Lock()
	defer u.mu.Unlock()
	now := u.now()
	if err != nil {
		if e, ok := u.cache[key]; ok && now.Before(e.expires) {
			return e.res, nil // stale beats an error page
		}
		return Result{}, err
	}
	if len(u.cache) >= u.maxKeys {
		for k, e := range u.cache { // drop expired entries, then anything, to stay bounded
			if now.After(e.expires) {
				delete(u.cache, k)
			}
		}
		for k := range u.cache {
			if len(u.cache) < u.maxKeys {
				break
			}
			delete(u.cache, k)
		}
	}
	u.cache[key] = entry{res: res, fresh: now.Add(u.ttl), expires: now.Add(u.ttl + u.stale)}
	return res, nil
}

func (u *Upstream) request(ctx context.Context, path string, q url.Values) (Result, error) {
	target := u.base + StoreAPI + path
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
	total, _ := strconv.Atoi(resp.Header.Get("X-WP-Total"))
	pages, _ := strconv.Atoi(resp.Header.Get("X-WP-TotalPages"))
	return Result{Body: body, Total: total, TotalPages: pages}, nil
}
