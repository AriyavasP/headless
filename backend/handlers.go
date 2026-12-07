package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"
)

// Fetcher is what the handlers need from the upstream.
type Fetcher interface {
	Get(ctx context.Context, path string, q url.Values) (result, error)
}

type Server struct {
	up     Fetcher
	apiKey string
}

type taxonomy struct {
	ID   int    `json:"id"`
	Slug string `json:"slug"`
}

var allowedOrderBy = map[string]bool{
	"date": true, "price": true, "popularity": true, "rating": true, "title": true, "menu_order": true,
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("GET /api/products", s.listProducts)
	mux.HandleFunc("GET /api/products/{slug}", s.getProduct)
	mux.HandleFunc("GET /api/best-sellers", s.bestSellers)
	mux.HandleFunc("GET /api/categories", s.listCategories)
	mux.HandleFunc("GET /api/categories/{slug}", s.getCategory)
	return s.auth(mux)
}

func (s *Server) auth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.apiKey != "" && r.URL.Path != "/healthz" {
			got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			if subtle.ConstantTimeCompare([]byte(got), []byte(s.apiKey)) != 1 {
				writeError(w, http.StatusUnauthorized, "unauthorized")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// GET /api/products?category=<slug>&brand=<slug>&page=1&per_page=12&orderby=date&order=desc
func (s *Server) listProducts(w http.ResponseWriter, r *http.Request) {
	in := r.URL.Query()
	q := url.Values{}
	q.Set("page", strconv.Itoa(intParam(in.Get("page"), 1, 1, 10000)))
	q.Set("per_page", strconv.Itoa(intParam(in.Get("per_page"), 12, 1, 100)))
	if ob := in.Get("orderby"); allowedOrderBy[ob] {
		q.Set("orderby", ob)
		if in.Get("order") == "asc" {
			q.Set("order", "asc")
		} else {
			q.Set("order", "desc")
		}
	}
	for param, path := range map[string]string{"category": "/products/categories", "brand": "/products/brands"} {
		slug := in.Get(param)
		if slug == "" {
			continue
		}
		t, err := s.findBySlug(r.Context(), path, slug)
		if errors.Is(err, errNotFound) {
			writePage(w, result{Body: []byte("[]")}) // unknown category or brand: empty listing
			return
		}
		if err != nil {
			writeUpstreamError(w, err)
			return
		}
		q.Set(param, strconv.Itoa(t.ID))
	}
	s.page(w, r, "/products", q)
}

func (s *Server) bestSellers(w http.ResponseWriter, r *http.Request) {
	q := url.Values{}
	q.Set("orderby", "popularity")
	q.Set("order", "desc")
	q.Set("per_page", strconv.Itoa(intParam(r.URL.Query().Get("limit"), 10, 1, 100)))
	s.page(w, r, "/products", q)
}

func (s *Server) getProduct(w http.ResponseWriter, r *http.Request) {
	q := url.Values{"slug": {r.PathValue("slug")}, "per_page": {"1"}}
	res, err := s.up.Get(r.Context(), "/products", q)
	if err != nil {
		writeUpstreamError(w, err)
		return
	}
	var items []json.RawMessage
	if err := json.Unmarshal(res.Body, &items); err != nil {
		writeUpstreamError(w, err)
		return
	}
	if len(items) == 0 {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	writeJSON(w, http.StatusOK, items[0])
}

func (s *Server) listCategories(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), "/products/categories", categoryQuery)
	if err != nil {
		writeUpstreamError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res.Body)
}

func (s *Server) getCategory(w http.ResponseWriter, r *http.Request) {
	res, err := s.up.Get(r.Context(), "/products/categories", categoryQuery)
	if err != nil {
		writeUpstreamError(w, err)
		return
	}
	var items []json.RawMessage
	if err := json.Unmarshal(res.Body, &items); err != nil {
		writeUpstreamError(w, err)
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

var categoryQuery = url.Values{"per_page": {"100"}}

var errNotFound = errors.New("not found")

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
		writeUpstreamError(w, err)
		return
	}
	writePage(w, res)
}

func writePage(w http.ResponseWriter, res result) {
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
		if err := json.NewEncoder(w).Encode(v); err != nil {
			log.Printf("encode: %v", err)
		}
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func writeUpstreamError(w http.ResponseWriter, err error) {
	log.Printf("upstream error: %v", err)
	writeError(w, http.StatusBadGateway, "upstream failure")
}
