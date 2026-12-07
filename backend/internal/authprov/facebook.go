package authprov

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
)

type Facebook struct {
	AppID        string
	AppSecret    string
	GraphVersion string

	AuthEndpoint  string
	GraphEndpoint string

	HTTP *http.Client
}

func NewFacebook(appID, appSecret, graphVersion string) *Facebook {
	if graphVersion == "" {
		graphVersion = "v26.0"
	}
	return &Facebook{
		AppID:         appID,
		AppSecret:     appSecret,
		GraphVersion:  graphVersion,
		AuthEndpoint:  "https://www.facebook.com",
		GraphEndpoint: "https://graph.facebook.com",
	}
}

func (f *Facebook) Name() string {
	return "facebook"
}

func (f *Facebook) AuthURL(state, challenge, nonce, redirectURI string) string {
	q := url.Values{}
	q.Set("client_id", f.AppID)
	q.Set("redirect_uri", redirectURI)
	q.Set("state", state)
	q.Set("response_type", "code")
	q.Set("scope", "email,public_profile")
	return strings.TrimRight(f.AuthEndpoint, "/") + "/" + f.graphVersion() + "/dialog/oauth?" + q.Encode()
}

func (f *Facebook) Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (Identity, error) {
	ver := f.graphVersion()

	tokenURL := strings.TrimRight(f.GraphEndpoint, "/") + "/" + ver + "/oauth/access_token"
	q := url.Values{}
	q.Set("client_id", f.AppID)
	q.Set("client_secret", f.AppSecret)
	q.Set("redirect_uri", redirectURI)
	q.Set("code", code)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, tokenURL+"?"+q.Encode(), nil)
	if err != nil {
		return Identity{}, ErrExchange
	}

	body, status, err := authDo(ctx, f.HTTP, req)
	if err != nil || status < 200 || status >= 300 {
		return Identity{}, ErrExchange
	}

	var tokenResp struct {
		AccessToken string `json:"access_token"`
	}
	if json.Unmarshal(body, &tokenResp) != nil || tokenResp.AccessToken == "" {
		return Identity{}, ErrExchange
	}

	meURL := strings.TrimRight(f.GraphEndpoint, "/") + "/" + ver + "/me"
	mq := url.Values{}
	mq.Set("fields", "id,email")
	mq.Set("appsecret_proof", appSecretProof(tokenResp.AccessToken, f.AppSecret))

	req, err = http.NewRequestWithContext(ctx, http.MethodGet, meURL+"?"+mq.Encode(), nil)
	if err != nil {
		return Identity{}, ErrExchange
	}
	req.Header.Set("Authorization", "Bearer "+tokenResp.AccessToken)

	body, status, err = authDo(ctx, f.HTTP, req)
	if err != nil || status < 200 || status >= 300 {
		return Identity{}, ErrExchange
	}

	var me struct {
		ID    string `json:"id"`
		Email string `json:"email"`
	}
	if json.Unmarshal(body, &me) != nil || me.ID == "" {
		return Identity{}, ErrExchange
	}

	return Identity{
		Subject:       me.ID,
		Email:         me.Email,
		EmailVerified: false,
	}, nil
}

func (f *Facebook) graphVersion() string {
	if f.GraphVersion == "" {
		return "v26.0"
	}
	return f.GraphVersion
}

func appSecretProof(accessToken, appSecret string) string {
	mac := hmac.New(sha256.New, []byte(appSecret))
	_, _ = mac.Write([]byte(accessToken))
	return hex.EncodeToString(mac.Sum(nil))
}
