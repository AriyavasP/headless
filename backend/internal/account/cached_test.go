package account

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	"headless/backend/internal/cache"
)

type cachedFakeClient struct {
	addressesCalls int
	addresses      map[int64]Addresses
	addressesErr   error
	saveResult     Addresses
	saveErr        error
}

func (f *cachedFakeClient) Orders(context.Context, int64, int, int) (OrderList, error) {
	return OrderList{}, nil
}

func (f *cachedFakeClient) Order(context.Context, int64, int64) (OrderDetail, error) {
	return OrderDetail{}, nil
}

func (f *cachedFakeClient) Addresses(_ context.Context, uid int64) (Addresses, error) {
	f.addressesCalls++
	if f.addressesErr != nil {
		return Addresses{}, f.addressesErr
	}
	return f.addresses[uid], nil
}

func (f *cachedFakeClient) SaveAddress(context.Context, int64, string, Address) (Addresses, error) {
	if f.saveErr != nil {
		return Addresses{}, f.saveErr
	}
	return f.saveResult, nil
}

func (f *cachedFakeClient) Profile(context.Context, int64) (Profile, error) {
	return Profile{}, nil
}

func (f *cachedFakeClient) SaveProfile(context.Context, int64, ProfileUpdate) (Profile, error) {
	return Profile{}, nil
}

func (f *cachedFakeClient) Coupons(context.Context, int64) (MemberCoupons, error) {
	return MemberCoupons{}, nil
}

func (f *cachedFakeClient) ClaimCoupon(context.Context, int64, string) (MemberCoupons, error) {
	return MemberCoupons{}, nil
}

func cachedTestAddresses(tag string) Addresses {
	return Addresses{
		Billing:  Address{FirstName: "Billing " + tag, City: "City " + tag},
		Shipping: Address{FirstName: "Shipping " + tag, City: "City " + tag},
	}
}

func TestCachedClientAddressesHit(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	want := cachedTestAddresses("one")
	inner := &cachedFakeClient{addresses: map[int64]Addresses{1: want}}
	store := cache.NewMemory(100)
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	first, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("first Addresses: %v", err)
	}
	second, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("second Addresses: %v", err)
	}
	if inner.addressesCalls != 1 {
		t.Fatalf("inner called %d times, want 1", inner.addressesCalls)
	}
	if first != second {
		t.Fatalf("results differ: %+v vs %+v", first, second)
	}
}

func TestCachedClientAddressesSeparateUsers(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	one := cachedTestAddresses("one")
	two := cachedTestAddresses("two")
	inner := &cachedFakeClient{addresses: map[int64]Addresses{1: one, 2: two}}
	store := cache.NewMemory(100)
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	gotOne, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("Addresses(1): %v", err)
	}
	gotTwo, err := c.Addresses(context.Background(), 2)
	if err != nil {
		t.Fatalf("Addresses(2): %v", err)
	}
	if gotOne != one {
		t.Fatalf("uid 1 got %+v, want %+v", gotOne, one)
	}
	if gotTwo != two {
		t.Fatalf("uid 2 got %+v, want %+v", gotTwo, two)
	}
	if gotOne == gotTwo {
		t.Fatal("different users shared an entry")
	}
	if inner.addressesCalls != 2 {
		t.Fatalf("inner called %d times, want 2", inner.addressesCalls)
	}
}

func TestCachedClientAddressesExpires(t *testing.T) {
	current := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	want := cachedTestAddresses("one")
	inner := &cachedFakeClient{addresses: map[int64]Addresses{1: want}}
	store := cache.NewMemory(100)
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return current }

	if _, err := c.Addresses(context.Background(), 1); err != nil {
		t.Fatalf("first Addresses: %v", err)
	}
	current = current.Add(2 * time.Minute)
	if _, err := c.Addresses(context.Background(), 1); err != nil {
		t.Fatalf("second Addresses: %v", err)
	}
	if inner.addressesCalls != 2 {
		t.Fatalf("inner called %d times, want 2", inner.addressesCalls)
	}
}

func TestCachedClientSaveAddressWriteThrough(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	old := cachedTestAddresses("old")
	saved := cachedTestAddresses("saved")
	inner := &cachedFakeClient{
		addresses:  map[int64]Addresses{1: old},
		saveResult: saved,
	}
	store := cache.NewMemory(100)
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	if _, err := c.Addresses(context.Background(), 1); err != nil {
		t.Fatalf("initial Addresses: %v", err)
	}
	if _, err := c.SaveAddress(context.Background(), 1, "billing", Address{}); err != nil {
		t.Fatalf("SaveAddress: %v", err)
	}
	got, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("Addresses after save: %v", err)
	}
	if got != saved {
		t.Fatalf("got %+v, want %+v", got, saved)
	}
	if inner.addressesCalls != 1 {
		t.Fatalf("inner Addresses called %d times, want 1", inner.addressesCalls)
	}
}

func TestCachedClientAddressesErrorNotCached(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	want := cachedTestAddresses("good")
	upstreamErr := errors.New("upstream down")
	inner := &cachedFakeClient{
		addresses:    map[int64]Addresses{1: want},
		addressesErr: upstreamErr,
	}
	store := cache.NewMemory(100)
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	if _, err := c.Addresses(context.Background(), 1); !errors.Is(err, upstreamErr) {
		t.Fatalf("got error %v, want %v", err, upstreamErr)
	}
	if inner.addressesCalls != 1 {
		t.Fatalf("inner called %d times, want 1", inner.addressesCalls)
	}
	inner.addressesErr = nil
	got, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("Addresses after clearing error: %v", err)
	}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	if inner.addressesCalls != 2 {
		t.Fatalf("inner called %d times, want 2", inner.addressesCalls)
	}
}

func TestCachedClientIgnoresStaleEntry(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	stale := cachedTestAddresses("stale")
	fresh := cachedTestAddresses("fresh")
	body, err := json.Marshal(stale)
	if err != nil {
		t.Fatalf("marshal stale: %v", err)
	}
	store := cache.NewMemory(100)
	store.Set(context.Background(), "account:addresses:1", cache.Entry{
		Body:    body,
		Fresh:   now.Add(-time.Minute),
		Expires: now.Add(time.Hour),
	})
	inner := &cachedFakeClient{addresses: map[int64]Addresses{1: fresh}}
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	got, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("Addresses: %v", err)
	}
	if got != fresh {
		t.Fatalf("got %+v, want %+v", got, fresh)
	}
	if inner.addressesCalls != 1 {
		t.Fatalf("inner called %d times, want 1", inner.addressesCalls)
	}
}

func TestCachedClientIgnoresGarbageBody(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	want := cachedTestAddresses("good")
	store := cache.NewMemory(100)
	store.Set(context.Background(), "account:addresses:1", cache.Entry{
		Body:    []byte("not json"),
		Fresh:   now.Add(time.Minute),
		Expires: now.Add(time.Minute),
	})
	inner := &cachedFakeClient{addresses: map[int64]Addresses{1: want}}
	c := NewCached(inner, store, time.Minute)
	c.now = func() time.Time { return now }

	got, err := c.Addresses(context.Background(), 1)
	if err != nil {
		t.Fatalf("Addresses: %v", err)
	}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	if inner.addressesCalls != 1 {
		t.Fatalf("inner called %d times, want 1", inner.addressesCalls)
	}
}
