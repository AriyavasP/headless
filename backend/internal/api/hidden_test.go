package api

import (
	"context"
	"errors"
	"net/url"
	"testing"

	"headless/backend/internal/woo"
)

type hiddenFetcher struct {
	result woo.Result
	err    error
	calls  int
	path   string
	query  url.Values
}

func (f *hiddenFetcher) Get(ctx context.Context, path string, q url.Values) (woo.Result, error) {
	f.calls++
	f.path = path
	f.query = url.Values{}
	for k, v := range q {
		f.query[k] = v
	}
	return f.result, f.err
}

func TestHiddenIsGiftName(t *testing.T) {
	tests := []struct {
		name string
		in   string
		want bool
	}{
		{
			name: "exact prefix",
			in:   "Free Gift Starbucks Card",
			want: true,
		},
		{
			name: "case and whitespace",
			in:   "  free gift mug  ",
			want: true,
		},
		{
			name: "html entity prefix",
			in:   "&nbsp;Free Gift Card",
			want: true,
		},
		{
			name: "free elsewhere",
			in:   "Coffee with free shipping",
			want: false,
		},
		{
			name: "thai gift word",
			in:   "ของแถม",
			want: false,
		},
		{
			name: "gift prefix contains thai word",
			in:   "Free Gift แถม",
			want: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := isGiftName(tt.in); got != tt.want {
				t.Fatalf("isGiftName(%q) = %v, want %v", tt.in, got, tt.want)
			}
		})
	}
}

func TestHiddenExcludeGifts(t *testing.T) {
	body := `[
		{"id": 301, "name": "Free Gift Mug"},
		{"id": 9, "name": "Coffee"},
		{"id": 42, "name": "  free gift starbuck card"},
		{"id": 7, "name": "Mug with free gift"},
		{"id": 8, "name": "ของแถม"}
	]`
	fetcher := &hiddenFetcher{result: woo.Result{Body: []byte(body)}}
	server := &Server{up: fetcher}
	q := url.Values{
		"exclude":  {"99"},
		"existing": {"keep"},
	}

	server.excludeGifts(context.Background(), q)

	if fetcher.calls != 1 {
		t.Fatalf("upstream calls = %d, want 1", fetcher.calls)
	}
	if fetcher.path != "/products" {
		t.Fatalf("path = %q, want /products", fetcher.path)
	}
	if got := fetcher.query.Get("search"); got != "Free Gift" {
		t.Fatalf("search = %q, want Free Gift", got)
	}
	if got := fetcher.query.Get("per_page"); got != "100" {
		t.Fatalf("per_page = %q, want 100", got)
	}
	if got := q.Get("exclude"); got != "42,301" {
		t.Fatalf("exclude = %q, want 42,301", got)
	}
	if got := q.Get("existing"); got != "keep" {
		t.Fatalf("existing = %q, want keep", got)
	}
}

func TestHiddenExcludeGiftsBestEffort(t *testing.T) {
	tests := []struct {
		name    string
		fetcher *hiddenFetcher
	}{
		{
			name:    "upstream error",
			fetcher: &hiddenFetcher{err: errors.New("upstream failed")},
		},
		{
			name:    "invalid json",
			fetcher: &hiddenFetcher{result: woo.Result{Body: []byte(`{`)}},
		},
		{
			name:    "no gifts",
			fetcher: &hiddenFetcher{result: woo.Result{Body: []byte(`[{"id": 1, "name": "Coffee"}]`)}},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			server := &Server{up: tt.fetcher}
			q := url.Values{"exclude": {"77"}}

			server.excludeGifts(context.Background(), q)

			if got := q.Get("exclude"); got != "77" {
				t.Fatalf("exclude = %q, want unchanged 77", got)
			}
		})
	}
}

func TestHiddenProduct(t *testing.T) {
	tests := []struct {
		name string
		raw  string
		want bool
	}{
		{
			name: "gift name",
			raw:  `{"name": "  free gift starbuck card", "categories": []}`,
			want: true,
		},
		{
			name: "gift name with html entity",
			raw:  `{"name": "&nbsp;Free Gift Card", "categories": []}`,
			want: true,
		},
		{
			name: "redeem category",
			raw:  `{"name": "Normal Product", "categories": [{"slug": "coffee"}, {"slug": "redeem"}]}`,
			want: true,
		},
		{
			name: "free elsewhere",
			raw:  `{"name": "Mug free shipping", "categories": [{"slug": "coffee"}]}`,
			want: false,
		},
		{
			name: "thai gift word",
			raw:  `{"name": "ของแถม", "categories": []}`,
			want: false,
		},
		{
			name: "invalid json",
			raw:  `{"name":`,
			want: false,
		},
		{
			name: "wrong json type",
			raw:  `[]`,
			want: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := hiddenProduct([]byte(tt.raw)); got != tt.want {
				t.Fatalf("hiddenProduct(%s) = %v, want %v", tt.raw, got, tt.want)
			}
		})
	}
}
