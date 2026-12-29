package api

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"unicode"
)

// serveEncodedSlugProduct handles product slugs that the Store API's slug query parameter
// cannot match. It returns false when the slug needs no special handling.
func (s *Server) serveEncodedSlugProduct(w http.ResponseWriter, r *http.Request) bool {
	slug := r.PathValue("slug")

	hasNonASCII := false
	for i := 0; i < len(slug); i++ {
		if slug[i] >= 0x80 {
			hasNonASCII = true
			break
		}
	}
	if !strings.Contains(slug, "%") && !hasNonASCII {
		return false
	}

	decoded := slug
	if strings.Contains(slug, "%") {
		var err error
		decoded, err = url.PathUnescape(slug)
		if err != nil {
			writeError(w, http.StatusNotFound, "product not found")
			return true
		}
	}

	if decoded == "" || decoded == "." || decoded == ".." || strings.ContainsAny(decoded, "/\\?#%") {
		writeError(w, http.StatusNotFound, "product not found")
		return true
	}
	for _, ch := range decoded {
		if unicode.IsControl(ch) {
			writeError(w, http.StatusNotFound, "product not found")
			return true
		}
	}

	res, err := s.up.Get(r.Context(), "/products/"+url.PathEscape(decoded), url.Values{})
	if err != nil {
		if strings.Contains(err.Error(), "status 404") {
			writeError(w, http.StatusNotFound, "product not found")
		} else {
			s.upstreamError(w, err)
		}
		return true
	}

	if hiddenProduct(res.Body) {
		writeError(w, http.StatusNotFound, "product not found")
		return true
	}
	writeJSON(w, http.StatusOK, json.RawMessage(res.Body))
	return true
}
