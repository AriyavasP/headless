package api

import (
	"encoding/json"
	"net/http"

	"headless/backend/internal/collected"
)

// WithCollected enables the per-account collected coupons routes.
func (s *Server) WithCollected(c collected.Store) *Server {
	s.collected = c
	return s
}

func (s *Server) collectedRoutes(mux *http.ServeMux) {
	if s.authDeps == nil || s.authDeps.Sessions == nil {
		return
	}
	store := s.collected
	if store == nil {
		return
	}

	mux.HandleFunc("GET /api/collected-coupons", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		codes, err := store.List(r.Context(), userID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeCollectedCodes(w, codes)
	})

	mux.HandleFunc("POST /api/collected-coupons/add", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
		var req struct {
			Codes []string `json:"codes"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if len(req.Codes) > collected.MaxItems {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		for _, code := range req.Codes {
			if !collected.ValidCode(code) {
				writeError(w, http.StatusBadRequest, "invalid request")
				return
			}
		}

		if err := store.Add(r.Context(), userID, req.Codes); err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		codes, err := store.List(r.Context(), userID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeCollectedCodes(w, codes)
	})
}

func writeCollectedCodes(w http.ResponseWriter, codes []string) {
	if codes == nil {
		codes = []string{}
	}
	b, _ := json.Marshal(map[string]any{"codes": codes})
	writeJSON(w, http.StatusOK, b)
}
