package authprov

import (
	"context"
	"net/url"
	"strconv"
	"strings"
)

type Mock struct{}

func NewMock() *Mock { return &Mock{} }

func (*Mock) Name() string { return "mock" }

func (*Mock) AuthURL(state, challenge, nonce, redirectURI string) string {
	q := url.Values{}
	q.Set("state", state)
	if challenge != "" {
		q.Set("code_challenge", challenge)
	}
	if nonce != "" {
		q.Set("nonce", nonce)
	}
	if redirectURI != "" {
		q.Set("redirect_uri", redirectURI)
	}
	return "/mock-provider?" + q.Encode()
}

func (*Mock) Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (Identity, error) {
	if !strings.HasPrefix(code, "ok:") {
		return Identity{}, ErrExchange
	}
	parts := strings.SplitN(code, ":", 4)
	if len(parts) != 4 || parts[0] != "ok" {
		return Identity{}, ErrExchange
	}
	subject, email, verifiedStr := parts[1], parts[2], parts[3]
	if subject == "" {
		return Identity{}, ErrExchange
	}
	verified, err := strconv.ParseBool(verifiedStr)
	if err != nil {
		return Identity{}, ErrExchange
	}
	return Identity{Subject: subject, Email: email, EmailVerified: verified}, nil
}
