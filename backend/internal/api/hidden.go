package api

import (
	"context"
	"encoding/json"
	"html"
	"net/url"
	"sort"
	"strconv"
	"strings"
)

func isGiftName(name string) bool {
	name = strings.TrimSpace(html.UnescapeString(name))
	return strings.HasPrefix(strings.ToLower(name), "free gift")
}

func (s *Server) excludeGifts(ctx context.Context, q url.Values) {
	if q == nil {
		return
	}
	params := url.Values{}
	params.Set("search", "Free Gift")
	params.Set("per_page", "100")

	res, err := s.up.Get(ctx, "/products", params)
	if err != nil {
		return
	}

	var products []struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
	}
	if err := json.Unmarshal(res.Body, &products); err != nil {
		return
	}

	var ids []int64
	for _, product := range products {
		if isGiftName(product.Name) {
			ids = append(ids, product.ID)
		}
	}
	if len(ids) == 0 {
		return
	}

	sort.Slice(ids, func(i, j int) bool {
		return ids[i] < ids[j]
	})

	parts := make([]string, len(ids))
	for i, id := range ids {
		parts[i] = strconv.FormatInt(id, 10)
	}
	q.Set("exclude", strings.Join(parts, ","))
}

func hiddenProduct(raw []byte) bool {
	var product struct {
		Name       string `json:"name"`
		Categories []struct {
			Slug string `json:"slug"`
		} `json:"categories"`
	}
	if err := json.Unmarshal(raw, &product); err != nil {
		return false
	}
	if isGiftName(product.Name) {
		return true
	}
	for _, category := range product.Categories {
		if category.Slug == "redeem" {
			return true
		}
	}
	return false
}
