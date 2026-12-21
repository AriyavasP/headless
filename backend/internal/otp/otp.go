package otp

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type Provider interface {
	Request(ctx context.Context, phone string) (token, ref string, err error)
	Verify(ctx context.Context, token, pin string) error
}

var ErrInvalidPIN = errors.New("invalid PIN")

type Mock struct{}

func (Mock) Request(ctx context.Context, phone string) (string, string, error) {
	return "mock-" + phone, "MOCK", nil
}

func (Mock) Verify(ctx context.Context, token, pin string) error {
	if pin == "123456" {
		return nil
	}
	return ErrInvalidPIN
}

const defaultMindEdgeBaseURL = "https://mindedge-sms-otp.mindedge.workers.dev"

type MindEdge struct {
	BaseURL string

	key           string
	secret        string
	signingSecret string
	origin        string
	client        *http.Client
}

func NewMindEdge(key, secret, signingSecret, origin string, client *http.Client) *MindEdge {
	if client == nil {
		client = http.DefaultClient
	}
	return &MindEdge{
		BaseURL:       defaultMindEdgeBaseURL,
		key:           key,
		secret:        secret,
		signingSecret: signingSecret,
		origin:        origin,
		client:        client,
	}
}

type mindEdgeRequestPayload struct {
	Key    string `json:"key"`
	Secret string `json:"secret"`
	MSISDN string `json:"msisdn"`
}

type mindEdgeVerifyPayload struct {
	Key    string `json:"key"`
	Secret string `json:"secret"`
	Token  string `json:"token"`
	PIN    string `json:"pin"`
}

func (m *MindEdge) Request(ctx context.Context, phone string) (token, ref string, err error) {
	resp, err := m.post(ctx, "/api/otp/request", mindEdgeRequestPayload{
		Key:    m.key,
		Secret: m.secret,
		MSISDN: phone,
	})
	if err != nil {
		return "", "", err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	if err != nil {
		return "", "", errors.New("otp request failed")
	}
	if resp.StatusCode != http.StatusOK {
		return "", "", fmt.Errorf("otp request failed with status %d", resp.StatusCode)
	}
	var payload struct {
		Token string          `json:"token"`
		RefNo json.RawMessage `json:"refno"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return "", "", errors.New("otp request failed")
	}
	if payload.Token == "" {
		return "", "", errors.New("otp request failed")
	}
	ref, err = mindEdgeRefNo(payload.RefNo)
	if err != nil {
		return "", "", err
	}
	return payload.Token, ref, nil
}

func (m *MindEdge) Verify(ctx context.Context, token, pin string) error {
	resp, err := m.post(ctx, "/api/otp/verify", mindEdgeVerifyPayload{
		Key:    m.key,
		Secret: m.secret,
		Token:  token,
		PIN:    pin,
	})
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10))
	switch resp.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusBadRequest,
		http.StatusUnauthorized,
		http.StatusForbidden,
		http.StatusNotFound,
		http.StatusGone,
		http.StatusUnprocessableEntity:
		return ErrInvalidPIN
	default:
		return fmt.Errorf("otp verify failed with status %d", resp.StatusCode)
	}
}

func (m *MindEdge) post(ctx context.Context, path string, payload any) (*http.Response, error) {
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, errors.New("otp request failed")
	}
	base := strings.TrimRight(m.BaseURL, "/")
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, base+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	mac := hmac.New(sha256.New, []byte(m.signingSecret))
	mac.Write(body)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", m.origin)
	req.Header.Set("x-signature-fast-checkout", hex.EncodeToString(mac.Sum(nil)))
	client := m.client
	if client == nil {
		client = http.DefaultClient
	}
	return client.Do(req)
}

func mindEdgeRefNo(raw json.RawMessage) (string, error) {
	if len(raw) == 0 || string(raw) == "null" {
		return "", nil
	}
	var s string
	if err := json.Unmarshal(raw, &s); err == nil {
		return s, nil
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var n json.Number
	if err := dec.Decode(&n); err == nil {
		return n.String(), nil
	}
	return "", errors.New("otp request failed")
}

func NormalizeMobile(s string) (string, bool) {
	digits := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		b := s[i]
		if b >= '0' && b <= '9' {
			digits = append(digits, b)
			continue
		}
		switch b {
		case ' ', '(', ')', '+', '-':
			continue
		default:
			return "", false
		}
	}
	if len(digits) != 10 || digits[0] != '0' || (digits[1] != '6' && digits[1] != '8' && digits[1] != '9') {
		return "", false
	}
	return string(digits), true
}

type Signer struct {
	secret []byte
	now    func() time.Time
}

func NewSigner(secret []byte, now func() time.Time) *Signer {
	if now == nil {
		now = time.Now
	}
	return &Signer{
		secret: append([]byte(nil), secret...),
		now:    now,
	}
}

type signerPayload struct {
	Kind  string `json:"kind"`
	Phone string `json:"phone"`
	Token string `json:"token"`
	Exp   int64  `json:"exp"`
}

func (s *Signer) Seal(kind, phone, token string, ttl time.Duration) string {
	payload, _ := json.Marshal(signerPayload{
		Kind:  kind,
		Phone: phone,
		Token: token,
		Exp:   s.now().Add(ttl).Unix(),
	})
	encodedPayload := base64.RawURLEncoding.EncodeToString(payload)
	sig := s.signature(payload)
	return encodedPayload + "." + base64.RawURLEncoding.EncodeToString(sig)
}

func (s *Signer) Open(kind, sealed string) (phone, token string, ok bool) {
	encodedPayload, encodedSig, found := strings.Cut(sealed, ".")
	if !found || strings.Contains(encodedSig, ".") {
		return "", "", false
	}
	payload, err := base64.RawURLEncoding.DecodeString(encodedPayload)
	if err != nil {
		return "", "", false
	}
	sig, err := base64.RawURLEncoding.DecodeString(encodedSig)
	if err != nil {
		return "", "", false
	}
	if !hmac.Equal(sig, s.signature(payload)) {
		return "", "", false
	}
	var claims signerPayload
	if err := json.Unmarshal(payload, &claims); err != nil {
		return "", "", false
	}
	if claims.Kind != kind || claims.Exp <= s.now().Unix() {
		return "", "", false
	}
	return claims.Phone, claims.Token, true
}

func (s *Signer) signature(payload []byte) []byte {
	mac := hmac.New(sha256.New, s.secret)
	mac.Write(payload)
	return mac.Sum(nil)
}
