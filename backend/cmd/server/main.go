package main

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"

	"headless/backend/internal/account"
	"headless/backend/internal/api"
	"headless/backend/internal/authprov"
	"headless/backend/internal/cache"
	"headless/backend/internal/checkoutguard"
	"headless/backend/internal/collected"
	"headless/backend/internal/config"
	"headless/backend/internal/db"
	"headless/backend/internal/linker"
	"headless/backend/internal/mock"
	"headless/backend/internal/notification"
	"headless/backend/internal/omise"
	"headless/backend/internal/otp"
	"headless/backend/internal/ratelimit"
	"headless/backend/internal/searchmiss"
	"headless/backend/internal/session"
	"headless/backend/internal/wishlist"
	"headless/backend/internal/woo"
	"headless/backend/internal/wpauth"
	"headless/backend/internal/wporder"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("fatal", "err", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	cfg, err := func() (config.Config, error) {
		// dev convenience: backend/.env, then the repo's .env (shared with Next.js); real env vars win
		if loaded, err := config.LoadDotEnv(".env", "../.env"); err != nil {
			return config.Config{}, err
		} else if len(loaded) > 0 {
			log.Info("loaded env files", "files", loaded)
		}
		return config.Load()
	}()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var checks []api.Check

	// Redis is optional and never fatal: without it (or when it goes down) the memory cache serves.
	var store cache.Store = cache.NewMemory(cfg.MaxCacheKeys)
	if cfg.RedisURL != "" {
		opts, err := redis.ParseURL(cfg.RedisURL)
		if err != nil {
			return errors.New("REDIS_URL is not a valid redis:// URL")
		}
		opts.DialTimeout = 300 * time.Millisecond // fail fast: the memory cache covers for Redis
		opts.MaxRetries = 0
		rdb := redis.NewClient(opts)
		defer rdb.Close()
		// the key prefix includes the upstream so switching between mock, local and production never serves the wrong data
		upstreamID := cfg.WooBaseURL
		if upstreamID == "" {
			upstreamID = "mock"
		}
		shared := cache.NewRedis(rdb, "rea:cache:"+upstreamID+":", log)
		if err := shared.Ping(ctx); err != nil {
			log.Warn("redis unreachable at startup, continuing; it is retried on every request", "err", err)
		}
		store = cache.Tiered{L1: store, L2: shared}
		checks = append(checks, api.Check{Name: "redis", Fn: shared.Ping})
	} else {
		log.Info("REDIS_URL is empty, caching in memory only")
	}

	// Postgres holds our own data. If it is configured it must work, so failures here are fatal.
	var pool *pgxpool.Pool
	if cfg.DatabaseURL != "" {
		var err error
		pool, err = db.Open(ctx, cfg.DatabaseURL)
		if err != nil {
			return err
		}
		defer pool.Close()
		if err := db.Migrate(ctx, pool, log); err != nil {
			return err
		}
		checks = append(checks, api.Check{Name: "postgres", Critical: true, Fn: pool.Ping})
	} else {
		log.Info("DATABASE_URL is empty, running without a database")
	}

	var misses searchmiss.Recorder = searchmiss.NewMemory()
	if pool != nil {
		misses = searchmiss.NewPG(pool)
	}

	var up api.Fetcher
	var cart api.Carter
	if cfg.WooBaseURL == "" {
		log.Info("WOOCOMMERCE_BASE_URL is empty, serving mock data")
		up = mock.NewUpstream(cfg, store)
		cart = mock.NewCartClient(cfg)
	} else {
		log.Info("proxying WooCommerce", "upstream", cfg.WooBaseURL)
		up = woo.New(cfg, nil, store)
		cart = woo.NewCartClient(cfg, nil)
	}

	apiSrv := api.New(up, cfg.APIKey, log).WithChecks(checks...).WithCart(cart).WithWooBaseURL(cfg.WooBaseURL).WithSearchMisses(misses)
	var guestOTPProvider otp.Provider
	switch cfg.OTPMode {
	case "mock":
		if guestOTPMockAllowed(cfg.WooBaseURL) {
			guestOTPProvider = otp.Mock{}
		} else {
			log.Warn("guest OTP mock requested but WooCommerce is not local, guest checkout is off")
		}
	case "mindedge":
		if cfg.OTPKey != "" && cfg.OTPSecret != "" && cfg.OTPSigningSecret != "" && cfg.OTPOrigin != "" {
			guestOTPProvider = otp.NewMindEdge(cfg.OTPKey, cfg.OTPSecret, cfg.OTPSigningSecret, cfg.OTPOrigin, &http.Client{Timeout: cfg.Timeout})
		} else {
			log.Warn("guest OTP mindedge configuration is incomplete, guest checkout is off")
		}
	default:
		log.Info("guest checkout is off", "mode", cfg.OTPMode)
	}
	apiSrv.WithGuestOTP(api.GuestOTPDeps{
		Provider: guestOTPProvider,
		Secret:   []byte(cfg.AuthSecret),
	})
	if pool != nil {
		apiSrv.WithCheckoutGuard(checkoutguard.NewPG(pool))
	} else {
		log.Warn("DATABASE_URL is empty, duplicate checkout protection is per process only")
	}
	if cfg.OmiseSecretKey != "" && cfg.WooBaseURL != "" && cfg.AuthSecret != "" && cfg.FrontendURL != "" {
		apiSrv.WithOmise(api.OmiseDeps{
			Client:     omise.NewHTTPClient(cfg.OmiseSecretKey, cfg.OmiseAPIBase, cfg.Timeout, nil),
			Orders:     wporder.NewHTTPClient(cfg.WooBaseURL, cfg.AuthSecret, cfg.Timeout, nil),
			ReturnBase: cfg.FrontendURL,
			Log:        log,
		})
		apiSrv.WithPaymentSocket(api.NewMemoryPaymentNotifier(), socketOrigins(cfg.WooBaseURL, cfg.FrontendURL, cfg.PublicURL))
		log.Info("omise payments enabled")
	} else {
		log.Info("omise payments are off", "needs", "OMISE_SECRET_KEY, WOOCOMMERCE_BASE_URL, REA_AUTH_SECRET and FRONTEND_URL (or PUBLIC_URL)")
	}

	if cfg.WooBaseURL == "" {
		// Development only: in-memory sessions, a fake WordPress and a fake login provider.
		wp := wpauth.NewMock()
		sessions := session.NewMemory(30*24*time.Hour, time.Now)
		ln := linker.New(linker.NewMemoryIdentities(), wp, map[string]bool{"mock": true}).
			WithOnRevoke(func(ctx context.Context, uid int64) error {
				return sessions.DeleteByUser(ctx, uid)
			})
		apiSrv.WithAuth(api.AuthDeps{
			Sessions:  sessions,
			WP:        wp,
			Providers: authprov.NewRegistry(authprov.NewMock()),
			States:    session.NewStates(10*time.Minute, time.Now),
			Linker:    ln,
			Pending:   linker.NewPending(10*time.Minute, time.Now),
			Limiter:   ratelimit.New(time.Now, 50000),
		})
		apiSrv.WithNotifications(notification.NewMemory(), cfg.AuthSecret, socketOrigins(cfg.WooBaseURL, cfg.FrontendURL, cfg.PublicURL))
		apiSrv.WithWishlist(wishlist.NewMemory()).WithCollected(collected.NewMemory()).WithAccount(account.NewMock())
		log.Info("login: mock providers enabled (development only)")
	} else if pool == nil || cfg.APIKey == "" || cfg.AuthSecret == "" || cfg.PublicURL == "" {
		log.Info("login is off: it needs DATABASE_URL, BACKEND_API_KEY, REA_AUTH_SECRET and PUBLIC_URL")
	} else if !secureTransport(cfg.WooBaseURL) {
		log.Warn("login is off: WOOCOMMERCE_BASE_URL must be https, localhost or an internal Docker service name because it carries passwords and the shared secret")
	} else {
		var provs []authprov.Provider
		trusted := map[string]bool{}  // only Google confirms the email address is verified
		var unverifiedSignup []string // owner decision: LINE and Facebook may create new accounts with an unverified email
		if cfg.GoogleID != "" && cfg.GoogleSecret != "" {
			provs = append(provs, authprov.NewGoogle(cfg.GoogleID, cfg.GoogleSecret))
			trusted["google"] = true
		}
		if cfg.LineID != "" && cfg.LineSecret != "" {
			provs = append(provs, authprov.NewLINE(cfg.LineID, cfg.LineSecret))
			unverifiedSignup = append(unverifiedSignup, "line")
		}
		if cfg.FacebookID != "" && cfg.FacebookSecret != "" {
			provs = append(provs, authprov.NewFacebook(cfg.FacebookID, cfg.FacebookSecret, cfg.FacebookGraphVersion))
			unverifiedSignup = append(unverifiedSignup, "facebook")
		}
		if len(provs) == 0 {
			log.Info("login is off: no provider is configured")
		} else {
			wp := wpauth.NewHTTPClient(cfg.WooBaseURL, cfg.AuthSecret, cfg.Timeout, nil)
			sessions := session.NewPG(pool, 30*24*time.Hour)
			ln := linker.New(linker.NewPGIdentities(pool), wp, trusted).WithUnverifiedSignup(unverifiedSignup...).
				WithOnRevoke(func(ctx context.Context, uid int64) error {
					return sessions.DeleteByUser(ctx, uid)
				})
			apiSrv.WithAuth(api.AuthDeps{
				Sessions:     sessions,
				WP:           wp,
				Providers:    authprov.NewRegistry(provs...),
				States:       session.NewStates(10*time.Minute, time.Now),
				Linker:       ln,
				Pending:      linker.NewPending(10*time.Minute, time.Now),
				Limiter:      ratelimit.New(time.Now, 50000),
				RedirectBase: cfg.PublicURL,
				MeCache:      store,
			})
			apiSrv.WithNotifications(notification.NewPG(pool), cfg.AuthSecret, socketOrigins(cfg.WooBaseURL, cfg.FrontendURL, cfg.PublicURL))
			apiSrv.WithCheckoutCustomerSecret(cfg.AuthSecret)
			apiSrv.WithWishlist(wishlist.NewPG(pool)).WithCollected(collected.NewPG(pool)).WithAccount(account.NewCached(account.NewHTTPClient(cfg.WooBaseURL, cfg.AuthSecret, cfg.Timeout, nil), store, 60*time.Second))
			log.Info("login enabled", "providers", len(provs))
		}
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           apiSrv.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      cfg.Timeout + 5*time.Second,
		IdleTimeout:       60 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		srv.Shutdown(shutdown)
	}()

	log.Info("listening", "addr", cfg.Addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func isLoopbackHost(host string) bool {
	switch host {
	case "localhost", "127.0.0.1", "::1":
		return true
	}
	return false
}

// isInternalHost reports whether host is loopback or an internal single-label
// DNS name. Docker service names are not routable on the public internet,
// while real domains always contain a dot.
func isInternalHost(host string) bool {
	if isLoopbackHost(host) {
		return true
	}
	if host == "" || len(host) > 63 {
		return false
	}
	if net.ParseIP(host) != nil {
		return false
	}
	if host[0] == '-' || host[len(host)-1] == '-' {
		return false
	}
	for i := 0; i < len(host); i++ {
		c := host[i]
		if (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' {
			continue
		}
		return false
	}
	return true
}

func guestOTPMockAllowed(wooBaseURL string) bool {
	if wooBaseURL == "" {
		return true
	}
	u, err := url.Parse(wooBaseURL)
	if err != nil {
		return false
	}
	return isInternalHost(u.Hostname())
}

// secureTransport reports whether secrets may be sent to base: https, or an internal host for development.
func secureTransport(base string) bool {
	u, err := url.Parse(base)
	if err != nil {
		return false
	}
	if u.Scheme == "https" {
		return true
	}
	return u.Scheme == "http" && isInternalHost(u.Hostname())
}

// socketOrigins lists the browser origins (host[:port]) allowed to open the payment WebSocket.
func socketOrigins(wooBaseURL string, urls ...string) []string {
	var out []string
	for _, raw := range urls {
		if u, err := url.Parse(raw); err == nil && u.Host != "" {
			out = append(out, u.Host)
		}
	}
	if u, err := url.Parse(wooBaseURL); err == nil && u.Scheme == "http" && isLoopbackHost(u.Hostname()) {
		out = append(out, "localhost:3000") // local development
	}
	return out
}
