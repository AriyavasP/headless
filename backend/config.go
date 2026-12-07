package main

import (
	"errors"
	"fmt"
	"os"
	"strings"
	"time"
)

// Config is read from the environment once at startup.
type Config struct {
	Addr         string        // listen address, from PORT
	WooBaseURL   string        // WordPress site root, e.g. http://localhost:8081
	CacheTTL     time.Duration // how long a successful upstream response is fresh
	StaleTTL     time.Duration // how long an expired response may still be served when upstream fails
	Timeout      time.Duration // per upstream request
	APIKey       string        // optional bearer token required from callers
	MaxCacheKeys int
}

func loadConfig() (Config, error) {
	c := Config{
		Addr:         ":" + getenv("PORT", "8080"),
		WooBaseURL:   strings.TrimRight(os.Getenv("WOOCOMMERCE_BASE_URL"), "/"),
		APIKey:       os.Getenv("BACKEND_API_KEY"),
		MaxCacheKeys: 1000,
	}
	if c.WooBaseURL == "" {
		return c, errors.New("WOOCOMMERCE_BASE_URL is required")
	}
	var err error
	if c.CacheTTL, err = getduration("CACHE_TTL", 60*time.Second); err != nil {
		return c, err
	}
	if c.StaleTTL, err = getduration("CACHE_STALE_TTL", 10*time.Minute); err != nil {
		return c, err
	}
	if c.Timeout, err = getduration("UPSTREAM_TIMEOUT", 8*time.Second); err != nil {
		return c, err
	}
	return c, nil
}

func getenv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func getduration(key string, def time.Duration) (time.Duration, error) {
	v := os.Getenv(key)
	if v == "" {
		return def, nil
	}
	d, err := time.ParseDuration(v)
	if err != nil {
		return 0, fmt.Errorf("%s: %w", key, err)
	}
	return d, nil
}
