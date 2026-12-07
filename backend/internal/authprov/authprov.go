// Package authprov defines OAuth/OIDC providers for account linking.
//
// The Mock provider must only be registered when WOOCOMMERCE_BASE_URL is empty.
package authprov

import (
	"context"
	"errors"
	"sort"
)

type Identity struct {
	Subject       string
	Email         string
	EmailVerified bool
}

type Provider interface {
	Name() string
	AuthURL(state, challenge, nonce, redirectURI string) string
	Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (Identity, error)
}

var ErrExchange = errors.New("authprov: exchange failed")

type Registry struct {
	m map[string]Provider
}

func NewRegistry(ps ...Provider) *Registry {
	r := &Registry{m: make(map[string]Provider, len(ps))}
	for _, p := range ps {
		if p != nil {
			r.m[p.Name()] = p
		}
	}
	return r
}

func (r *Registry) Get(name string) (Provider, bool) {
	if r == nil {
		return nil, false
	}
	p, ok := r.m[name]
	return p, ok
}

func (r *Registry) Names() []string {
	if r == nil {
		return nil
	}
	names := make([]string, 0, len(r.m))
	for n := range r.m {
		names = append(names, n)
	}
	sort.Strings(names)
	return names
}
