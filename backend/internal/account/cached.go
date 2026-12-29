package account

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"headless/backend/internal/cache"
)

type CachedClient struct {
	inner Client
	store cache.Store
	ttl   time.Duration
	now   func() time.Time
}

func NewCached(inner Client, store cache.Store, ttl time.Duration) *CachedClient {
	return &CachedClient{inner: inner, store: store, ttl: ttl, now: time.Now}
}

func addressCacheKey(uid int64) string {
	return "account:addresses:" + strconv.FormatInt(uid, 10)
}

func (c *CachedClient) storeAddresses(ctx context.Context, key string, addrs Addresses, now time.Time) {
	b, err := json.Marshal(addrs)
	if err != nil {
		return
	}
	fresh := now.Add(c.ttl)
	c.store.Set(ctx, key, cache.Entry{Body: b, Fresh: fresh, Expires: fresh})
}

func (c *CachedClient) Addresses(ctx context.Context, uid int64) (Addresses, error) {
	key := addressCacheKey(uid)
	now := c.now()
	if e, ok := c.store.Get(ctx, key); ok && now.Before(e.Fresh) {
		var addrs Addresses
		if err := json.Unmarshal(e.Body, &addrs); err == nil {
			return addrs, nil
		}
	}
	addrs, err := c.inner.Addresses(ctx, uid)
	if err != nil {
		return Addresses{}, err
	}
	c.storeAddresses(ctx, key, addrs, c.now())
	return addrs, nil
}

func (c *CachedClient) SaveAddress(ctx context.Context, uid int64, kind string, a Address) (Addresses, error) {
	addrs, err := c.inner.SaveAddress(ctx, uid, kind, a)
	if err != nil {
		return Addresses{}, err
	}
	c.storeAddresses(ctx, addressCacheKey(uid), addrs, c.now())
	return addrs, nil
}

func (c *CachedClient) Orders(ctx context.Context, uid int64, page, perPage int) (OrderList, error) {
	return c.inner.Orders(ctx, uid, page, perPage)
}

func (c *CachedClient) Order(ctx context.Context, uid, orderID int64) (OrderDetail, error) {
	return c.inner.Order(ctx, uid, orderID)
}

func (c *CachedClient) Profile(ctx context.Context, uid int64) (Profile, error) {
	return c.inner.Profile(ctx, uid)
}

func (c *CachedClient) SaveProfile(ctx context.Context, uid int64, in ProfileUpdate) (Profile, error) {
	return c.inner.SaveProfile(ctx, uid, in)
}

func (c *CachedClient) Coupons(ctx context.Context, uid int64) (MemberCoupons, error) {
	return c.inner.Coupons(ctx, uid)
}

func (c *CachedClient) ClaimCoupon(ctx context.Context, uid int64, kind string) (MemberCoupons, error) {
	return c.inner.ClaimCoupon(ctx, uid, kind)
}

var _ Client = (*CachedClient)(nil)
