package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"headless/backend/internal/api"
	"headless/backend/internal/config"
	"headless/backend/internal/mock"
	"headless/backend/internal/woo"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("fatal", "err", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	var up api.Fetcher
	if cfg.WooBaseURL == "" {
		log.Info("WOOCOMMERCE_BASE_URL is empty, serving mock data")
		up = mock.NewUpstream(cfg)
	} else {
		log.Info("proxying WooCommerce", "upstream", cfg.WooBaseURL)
		up = woo.New(cfg, nil)
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           api.New(up, cfg.APIKey, log).Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      cfg.Timeout + 5*time.Second,
		IdleTimeout:       60 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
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
