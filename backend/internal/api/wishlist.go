package api

import (
	"encoding/json"
	"net/http"
	"time"

	"headless/backend/internal/wishlist"
)

// WithWishlist enables the per-account wishlist routes.
func (s *Server) WithWishlist(w wishlist.Store) *Server {
	s.wishlist = w
	return s
}

func (s *Server) wishlistRoutes(mux *http.ServeMux) {
	if s.authDeps == nil || s.authDeps.Sessions == nil {
		return
	}
	store := s.wishlist
	if store == nil {
		return
	}

	mux.HandleFunc("GET /api/wishlist", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}
		items, err := store.ListItems(r.Context(), userID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeWishlist(w, items)
	})

	mux.HandleFunc("POST /api/wishlist/add", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
		var req struct {
			IDs []int64 `json:"ids"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if len(req.IDs) > wishlist.MaxItems {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		for _, id := range req.IDs {
			if id <= 0 {
				writeError(w, http.StatusBadRequest, "invalid request")
				return
			}
		}

		if err := store.Add(r.Context(), userID, req.IDs); err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		items, err := store.ListItems(r.Context(), userID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeWishlist(w, items)
	})

	mux.HandleFunc("POST /api/wishlist/remove", func(w http.ResponseWriter, r *http.Request) {
		noStore(w)
		userID, ok := s.wishlistUser(w, r)
		if !ok {
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 1024)
		var req struct {
			ID int64 `json:"id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}
		if req.ID <= 0 {
			writeError(w, http.StatusBadRequest, "invalid request")
			return
		}

		if err := store.Remove(r.Context(), userID, req.ID); err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		items, err := store.ListItems(r.Context(), userID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "internal error")
			return
		}
		writeWishlist(w, items)
	})
}

func (s *Server) wishlistUser(w http.ResponseWriter, r *http.Request) (int64, bool) {
	token := r.Header.Get("Session-Token")
	if token == "" || len(token) > 128 {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return 0, false
	}
	uid, ok, err := s.authDeps.Sessions.Lookup(r.Context(), token)
	if err != nil || !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return 0, false
	}
	return uid, true
}

type wishlistItemJSON struct {
	ID      int64  `json:"id"`
	AddedAt string `json:"addedAt"`
}

func writeWishlist(w http.ResponseWriter, items []wishlist.Item) {
	if items == nil {
		items = []wishlist.Item{}
	}
	ids := make([]int64, len(items))
	out := make([]wishlistItemJSON, len(items))
	for i, it := range items {
		ids[i] = it.ID
		out[i] = wishlistItemJSON{ID: it.ID, AddedAt: it.AddedAt.UTC().Format(time.RFC3339)}
	}
	b, _ := json.Marshal(map[string]any{"ids": ids, "items": out})
	writeJSON(w, http.StatusOK, b)
}
