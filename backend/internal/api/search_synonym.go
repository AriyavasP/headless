package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"

	"headless/backend/internal/searchmiss"
	"headless/backend/internal/synonym"
	"headless/backend/internal/woo"
)

func (s *Server) WithSearchMisses(r searchmiss.Recorder) *Server {
	s.searchMisses = r
	return s
}

func (s *Server) listSearchMisses(w http.ResponseWriter, r *http.Request) {
	if s.apiKey == "" {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	limit := intParam(r.URL.Query().Get("limit"), 50, 1, 200)
	items := []searchmiss.Miss{}
	if s.searchMisses != nil {
		got, err := s.searchMisses.Top(r.Context(), limit)
		if err != nil {
			s.log.Error("search misses top failed", "err", err)
			writeError(w, http.StatusInternalServerError, "search misses unavailable")
			return
		}
		if got != nil {
			items = got
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) listProductsSynonymOrMiss(w http.ResponseWriter, r *http.Request, q, in url.Values) bool {
	search := q.Get("search")
	logMiss := searchMissEligible(in, q)
	if search != "" && in.Get("include") == "" {
		terms := synonym.Expand(search)
		if len(terms) > 1 {
			s.listProductsTerms(w, r, q, terms, logMiss)
			return true
		}
	}
	if logMiss {
		s.listProductsWithMiss(w, r, q, search)
		return true
	}
	return false
}

func searchMissEligible(in, q url.Values) bool {
	if in.Get("log_miss") != "1" {
		return false
	}
	if strings.TrimSpace(q.Get("search")) == "" {
		return false
	}
	if intParam(q.Get("page"), 1, 1, 10000) != 1 {
		return false
	}
	for _, param := range []string{"category", "brand", "min_price", "max_price", "group", "include"} {
		if strings.TrimSpace(in.Get(param)) != "" {
			return false
		}
	}
	return true
}

func (s *Server) listProductsWithMiss(w http.ResponseWriter, r *http.Request, q url.Values, search string) {
	res, err := s.up.Get(r.Context(), "/products", q)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	writePage(w, res)
	if res.Total == 0 {
		s.recordSearchMiss(r.Context(), search)
	}
}

func (s *Server) listProductsTerms(w http.ResponseWriter, r *http.Request, q url.Values, terms []string, logMiss bool) {
	page := intParam(q.Get("page"), 1, 1, 10000)
	perPage := intParam(q.Get("per_page"), 12, 1, 100)

	type mergedProduct struct {
		raw   json.RawMessage
		price float64
	}
	var merged []mergedProduct
	seen := map[string]bool{}

	for _, term := range terms {
		tq := synonymCloneQuery(q)
		tq.Set("page", "1")
		tq.Set("per_page", "100")
		tq.Set("search", term)
		res, err := s.up.Get(r.Context(), "/products", tq)
		if err != nil {
			s.upstreamError(w, err)
			return
		}
		var items []json.RawMessage
		if err := json.Unmarshal(res.Body, &items); err != nil {
			s.upstreamError(w, err)
			return
		}
		for _, raw := range items {
			var meta struct {
				ID     json.RawMessage `json:"id"`
				Prices struct {
					Price json.RawMessage `json:"price"`
				} `json:"prices"`
			}
			_ = json.Unmarshal(raw, &meta)
			if len(meta.ID) > 0 {
				key := strings.Trim(strings.TrimSpace(string(meta.ID)), "\"")
				if key != "" {
					if seen[key] {
						continue
					}
					seen[key] = true
				}
			}
			merged = append(merged, mergedProduct{raw: raw, price: productPrice(meta.Prices.Price)})
		}
	}

	if q.Get("orderby") == "price" {
		desc := q.Get("order") == "desc"
		sort.SliceStable(merged, func(i, j int) bool {
			if desc {
				return merged[i].price > merged[j].price
			}
			return merged[i].price < merged[j].price
		})
	}

	total := len(merged)
	totalPages := 0
	if total > 0 {
		totalPages = (total + perPage - 1) / perPage
	}
	start := (page - 1) * perPage
	if start > total {
		start = total
	}
	end := start + perPage
	if end > total {
		end = total
	}
	pageItems := make([]json.RawMessage, 0, end-start)
	for i := start; i < end; i++ {
		pageItems = append(pageItems, merged[i].raw)
	}
	body, err := json.Marshal(pageItems)
	if err != nil {
		s.upstreamError(w, err)
		return
	}
	writePage(w, woo.Result{Body: body, Total: total, TotalPages: totalPages})
	if logMiss && total == 0 {
		s.recordSearchMiss(r.Context(), q.Get("search"))
	}
}

func (s *Server) recordSearchMiss(ctx context.Context, term string) {
	if s.searchMisses == nil {
		return
	}
	if err := s.searchMisses.Record(ctx, term); err != nil {
		s.log.Warn("search miss record failed", "err", err)
	}
}

func synonymCloneQuery(v url.Values) url.Values {
	out := make(url.Values, len(v))
	for k, vals := range v {
		out[k] = append([]string(nil), vals...)
	}
	return out
}

func productPrice(raw json.RawMessage) float64 {
	if len(raw) == 0 {
		return 0
	}
	var str string
	if err := json.Unmarshal(raw, &str); err == nil {
		n, _ := strconv.ParseFloat(strings.TrimSpace(str), 64)
		return n
	}
	var num float64
	if err := json.Unmarshal(raw, &num); err == nil {
		return num
	}
	return 0
}
