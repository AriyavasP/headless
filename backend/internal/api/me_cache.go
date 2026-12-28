package api

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"headless/backend/internal/cache"
)

const meCacheTTL = 60 * time.Second

type meCacheValue struct {
	ID          int64  `json:"id"`
	DisplayName string `json:"display_name"`
}

func meCacheKey(uid int64) string {
	return "auth:me:" + strconv.FormatInt(uid, 10)
}

func (s *Server) readMeCache(ctx context.Context, uid int64) (meCacheValue, bool) {
	if s.authDeps == nil || s.authDeps.MeCache == nil {
		return meCacheValue{}, false
	}
	e, ok := s.authDeps.MeCache.Get(ctx, meCacheKey(uid))
	if !ok || !time.Now().Before(e.Fresh) {
		return meCacheValue{}, false
	}
	var v meCacheValue
	if err := json.Unmarshal(e.Body, &v); err != nil || v.ID != uid {
		return meCacheValue{}, false
	}
	return v, true
}

func (s *Server) writeMeCache(ctx context.Context, uid int64, displayName string) {
	if s.authDeps == nil || s.authDeps.MeCache == nil {
		return
	}
	body, err := json.Marshal(meCacheValue{ID: uid, DisplayName: displayName})
	if err != nil {
		return
	}
	expires := time.Now().Add(meCacheTTL)
	s.authDeps.MeCache.Set(ctx, meCacheKey(uid), cache.Entry{
		Body:    body,
		Fresh:   expires,
		Expires: expires,
	})
}

func (s *Server) refreshMe(ctx context.Context, uid int64, displayName string) {
	s.writeMeCache(ctx, uid, displayName)
}
