// Package config reads the service configuration from the environment.
package config

import (
	"fmt"
	"os"
	"strings"
	"time"
)

type Config struct {
	Addr         string        // listen address, from PORT
	WooBaseURL   string        // WordPress site root, e.g. http://localhost:8081; empty means mock data
	CacheTTL     time.Duration // how long a successful upstream response is fresh
	StaleTTL     time.Duration // how long an expired response may still be served when upstream fails
	Timeout      time.Duration // per upstream request
	APIKey       string        // optional bearer token required from callers
	RedisURL     string        // optional, shared cache; empty means memory only
	DatabaseURL  string        // optional, Postgres for our own data; empty means no database
	AuthSecret   string        // shared secret for the WordPress rea-auth plugin
	MaxCacheKeys int
}

func Load() (Config, error) {
	c := Config{
		Addr:         ":" + getenv("PORT", "8080"),
		WooBaseURL:   strings.TrimRight(os.Getenv("WOOCOMMERCE_BASE_URL"), "/"),
		APIKey:       os.Getenv("BACKEND_API_KEY"),
		RedisURL:     os.Getenv("REDIS_URL"),
		DatabaseURL:  os.Getenv("DATABASE_URL"),
		AuthSecret:   os.Getenv("REA_AUTH_SECRET"),
		MaxCacheKeys: 1000,
	}
	var err error
	if c.CacheTTL, err = duration("CACHE_TTL", 60*time.Second); err != nil {
		return c, err
	}
	if c.StaleTTL, err = duration("CACHE_STALE_TTL", 10*time.Minute); err != nil {
		return c, err
	}
	if c.Timeout, err = duration("UPSTREAM_TIMEOUT", 8*time.Second); err != nil {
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

func duration(key string, def time.Duration) (time.Duration, error) {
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
