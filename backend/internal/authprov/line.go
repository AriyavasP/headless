package authprov

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"net/http"
	"net/url"
	"time"
)

type LINE struct {
	ChannelID     string
	ChannelSecret string

	AuthEndpoint   string
	TokenEndpoint  string
	VerifyEndpoint string

	HTTP *http.Client
}

func NewLINE(channelID, channelSecret string) *LINE {
	return &LINE{
		ChannelID:      channelID,
		ChannelSecret:  channelSecret,
		AuthEndpoint:   "https://access.line.me/oauth2/v2.1/authorize",
		TokenEndpoint:  "https://api.line.me/oauth2/v2.1/token",
		VerifyEndpoint: "https://api.line.me/oauth2/v2.1/verify",
	}
}

func (l *LINE) Name() string {
	return "line"
}

func (l *LINE) AuthURL(state, challenge, nonce, redirectURI string) string {
	q := url.Values{}
	q.Set("response_type", "code")
	q.Set("client_id", l.ChannelID)
	q.Set("redirect_uri", redirectURI)
	q.Set("state", state)
	q.Set("scope", "openid email")
	q.Set("nonce", nonce)
	q.Set("code_challenge", challenge)
	q.Set("code_challenge_method", "S256")
	return l.AuthEndpoint + "?" + q.Encode()
}

func (l *LINE) Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (Identity, error) {
	form := url.Values{}
	form.Set("code", code)
	form.Set("client_id", l.ChannelID)
	form.Set("client_secret", l.ChannelSecret)
	form.Set("redirect_uri", redirectURI)
	form.Set("grant_type", "authorization_code")
	form.Set("code_verifier", verifier)

	body, status, err := authPostForm(ctx, l.HTTP, l.TokenEndpoint, form)
	if err != nil || status < 200 || status >= 300 {
		return Identity{}, ErrExchange
	}

	var tokenResp struct {
		IDToken string `json:"id_token"`
	}
	if json.Unmarshal(body, &tokenResp) != nil || tokenResp.IDToken == "" {
		return Identity{}, ErrExchange
	}

	form = url.Values{}
	form.Set("id_token", tokenResp.IDToken)
	form.Set("client_id", l.ChannelID)

	body, status, err = authPostForm(ctx, l.HTTP, l.VerifyEndpoint, form)
	if err != nil || status < 200 || status >= 300 {
		return Identity{}, ErrExchange
	}

	var claims struct {
		Iss   string `json:"iss"`
		Sub   string `json:"sub"`
		Aud   string `json:"aud"`
		Exp   int64  `json:"exp"`
		Nonce string `json:"nonce"`
		Email string `json:"email"`
	}
	if json.Unmarshal(body, &claims) != nil {
		return Identity{}, ErrExchange
	}
	if claims.Iss != "https://access.line.me" {
		return Identity{}, ErrExchange
	}
	if claims.Aud != l.ChannelID {
		return Identity{}, ErrExchange
	}
	if !time.Now().Before(time.Unix(claims.Exp, 0)) {
		return Identity{}, ErrExchange
	}
	if subtle.ConstantTimeCompare([]byte(claims.Nonce), []byte(nonce)) != 1 {
		return Identity{}, ErrExchange
	}
	if claims.Sub == "" {
		return Identity{}, ErrExchange
	}

	return Identity{
		Subject:       claims.Sub,
		Email:         claims.Email,
		EmailVerified: false,
	}, nil
}
