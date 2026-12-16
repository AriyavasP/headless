package omise

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	defaultBaseURL       = "https://api.omise.co"
	maxResponseBodyBytes = int64(256 * 1024)
)

var (
	ErrNotFound    = errors.New("omise: charge not found")
	ErrUnavailable = errors.New("omise: service unavailable")
	ErrRejected    = errors.New("omise: request rejected")
)

var (
	chargeIDPattern     = regexp.MustCompile(`^chrg_[A-Za-z0-9_]{6,64}$`)
	errResponseTooLarge = errors.New("omise: response body exceeds 256 KiB")
)

type Source struct {
	Type              string `json:"type"`
	ScannableImageURL string `json:"-"`
}

type Charge struct {
	ID             string            `json:"id"`
	Status         string            `json:"status"`
	Amount         int               `json:"amount"`
	Currency       string            `json:"currency"`
	Paid           bool              `json:"paid"`
	Expired        bool              `json:"expired"`
	ExpiresAt      string            `json:"expires_at"`
	AuthorizeURI   string            `json:"authorize_uri"`
	FailureCode    string            `json:"failure_code"`
	FailureMessage string            `json:"failure_message"`
	Source         Source            `json:"source"`
	Metadata       map[string]string `json:"metadata"`
}

type ChargeRequest struct {
	Amount         int
	Currency       string
	Description    string
	ReturnURI      string
	Metadata       map[string]string
	Card           string
	SourceType     string
	SourcePhone    string
	IdempotencyKey string
}

type Client interface {
	CreateCharge(ctx context.Context, req ChargeRequest) (Charge, error)
	GetCharge(ctx context.Context, id string) (Charge, error)
}

type APIError struct {
	Status int
	Code   string
}

func (e *APIError) Error() string {
	if e == nil {
		return ErrRejected.Error()
	}
	if e.Code == "" {
		return fmt.Sprintf("%s: HTTP %d", ErrRejected.Error(), e.Status)
	}
	return fmt.Sprintf("%s: HTTP %d: %s", ErrRejected.Error(), e.Status, e.Code)
}

func (e *APIError) Is(target error) bool {
	return target == ErrRejected
}

func (e *APIError) Unwrap() error {
	return ErrRejected
}

type HTTPClient struct {
	secretKey  string
	baseURL    string
	httpClient *http.Client
}

var _ Client = (*HTTPClient)(nil)

func NewHTTPClient(secretKey string, baseURL string, timeout time.Duration, rt http.RoundTripper) *HTTPClient {
	if baseURL == "" {
		baseURL = defaultBaseURL
	}
	baseURL = strings.TrimRight(baseURL, "/")

	return &HTTPClient{
		secretKey: secretKey,
		baseURL:   baseURL,
		httpClient: &http.Client{
			Timeout:   timeout,
			Transport: rt,
			CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}
}

func (c *HTTPClient) CreateCharge(ctx context.Context, req ChargeRequest) (Charge, error) {
	if err := validateChargeRequest(req); err != nil {
		return Charge{}, err
	}

	currency := req.Currency
	if currency == "" {
		currency = "thb"
	}

	form := make(url.Values)
	form.Set("amount", strconv.Itoa(req.Amount))
	form.Set("currency", currency)
	form.Set("description", req.Description)
	form.Set("return_uri", req.ReturnURI)
	if req.Card != "" {
		form.Set("card", req.Card)
	}
	if req.SourceType != "" {
		form.Set("source[type]", req.SourceType)
	}
	if req.SourcePhone != "" {
		form.Set("source[phone_number]", req.SourcePhone)
	}

	metadataKeys := make([]string, 0, len(req.Metadata))
	for key := range req.Metadata {
		metadataKeys = append(metadataKeys, key)
	}
	sort.Strings(metadataKeys)
	for _, key := range metadataKeys {
		form.Add("metadata["+key+"]", req.Metadata[key])
	}

	httpReq, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		c.baseURL+"/charges",
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return Charge{}, fmt.Errorf("omise: create charge request: %w", redactError(err, c.secretKey))
	}

	httpReq.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	httpReq.SetBasicAuth(c.secretKey, "")
	if key := chargeIdempotencyKey(req); key != "" {
		httpReq.Header.Set("Idempotency-Key", key)
	}

	return c.do(httpReq)
}

func (c *HTTPClient) GetCharge(ctx context.Context, id string) (Charge, error) {
	if !chargeIDPattern.MatchString(id) {
		return Charge{}, ErrNotFound
	}

	httpReq, err := http.NewRequestWithContext(
		ctx,
		http.MethodGet,
		c.baseURL+"/charges/"+id,
		nil,
	)
	if err != nil {
		return Charge{}, fmt.Errorf("omise: get charge request: %w", redactError(err, c.secretKey))
	}

	httpReq.SetBasicAuth(c.secretKey, "")
	return c.do(httpReq)
}

func validateChargeRequest(req ChargeRequest) error {
	if req.Amount <= 0 {
		return errors.New("omise: amount must be greater than zero")
	}
	if (req.Card == "") == (req.SourceType == "") {
		return errors.New("omise: exactly one of card or source type must be set")
	}
	return nil
}

func chargeIdempotencyKey(req ChargeRequest) string {
	orderID := req.Metadata["order_id"]
	callerKey := req.IdempotencyKey

	switch {
	case orderID == "":
		return callerKey
	case callerKey == "":
		return orderID
	default:
		return orderID + ":" + callerKey
	}
}

func (c *HTTPClient) do(req *http.Request) (Charge, error) {
	resp, err := c.httpClient.Do(req)
	if err != nil {
		if resp != nil && resp.Body != nil {
			_ = resp.Body.Close()
		}
		return Charge{}, fmt.Errorf("%w: %w", ErrUnavailable, redactError(err, c.secretKey))
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return Charge{}, ErrNotFound
	}

	if resp.StatusCode >= 500 && resp.StatusCode <= 599 {
		return Charge{}, fmt.Errorf("%w: HTTP %d", ErrUnavailable, resp.StatusCode)
	}

	if resp.StatusCode >= 400 && resp.StatusCode <= 499 {
		body, readErr := readResponseBody(resp.Body)
		code := ""
		if readErr == nil {
			code = parseAPIErrorCode(body)
		}
		code = redactText(code, c.secretKey)
		return Charge{}, &APIError{Status: resp.StatusCode, Code: code}
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return Charge{}, fmt.Errorf("omise: unexpected HTTP status %d", resp.StatusCode)
	}

	body, err := readResponseBody(resp.Body)
	if err != nil {
		return Charge{}, fmt.Errorf("%w: %w", ErrUnavailable, redactError(err, c.secretKey))
	}

	charge, err := parseCharge(body)
	if err != nil {
		return Charge{}, fmt.Errorf("omise: decode charge: %w", redactError(err, c.secretKey))
	}
	return charge, nil
}

func readResponseBody(r io.Reader) ([]byte, error) {
	body, err := io.ReadAll(io.LimitReader(r, maxResponseBodyBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(body)) > maxResponseBodyBytes {
		return nil, errResponseTooLarge
	}
	return body, nil
}

type chargeJSON struct {
	ID             string `json:"id"`
	Status         string `json:"status"`
	Amount         int    `json:"amount"`
	Currency       string `json:"currency"`
	Paid           bool   `json:"paid"`
	Expired        bool   `json:"expired"`
	ExpiresAt      string `json:"expires_at"`
	AuthorizeURI   string `json:"authorize_uri"`
	FailureCode    string `json:"failure_code"`
	FailureMessage string `json:"failure_message"`
	Source         struct {
		Type          string `json:"type"`
		ScannableCode struct {
			Image struct {
				DownloadURI string `json:"download_uri"`
			} `json:"image"`
		} `json:"scannable_code"`
	} `json:"source"`
	Metadata json.RawMessage `json:"metadata"`
}

func parseCharge(body []byte) (Charge, error) {
	var raw chargeJSON
	if err := json.Unmarshal(body, &raw); err != nil {
		return Charge{}, err
	}

	charge := Charge{
		ID:             raw.ID,
		Status:         raw.Status,
		Amount:         raw.Amount,
		Currency:       raw.Currency,
		Paid:           raw.Paid,
		Expired:        raw.Expired,
		ExpiresAt:      raw.ExpiresAt,
		AuthorizeURI:   raw.AuthorizeURI,
		FailureCode:    raw.FailureCode,
		FailureMessage: raw.FailureMessage,
		Source: Source{
			Type:              raw.Source.Type,
			ScannableImageURL: raw.Source.ScannableCode.Image.DownloadURI,
		},
		Metadata: decodeMetadata(raw.Metadata),
	}
	return charge, nil
}

func decodeMetadata(raw json.RawMessage) map[string]string {
	if len(raw) == 0 {
		return nil
	}

	var entries map[string]json.RawMessage
	if err := json.Unmarshal(raw, &entries); err != nil || entries == nil {
		return nil
	}

	metadata := make(map[string]string, len(entries))
	for key, rawValue := range entries {
		var value any
		if err := json.Unmarshal(rawValue, &value); err != nil {
			continue
		}
		if text, ok := value.(string); ok {
			metadata[key] = text
		}
	}
	return metadata
}

func parseAPIErrorCode(body []byte) string {
	var payload struct {
		Code string `json:"code"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ""
	}
	return payload.Code
}

type redactedError struct {
	err    error
	secret string
}

func (e *redactedError) Error() string {
	if e == nil || e.err == nil {
		return ""
	}
	return redactText(e.err.Error(), e.secret)
}

func (e *redactedError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.err
}

func redactError(err error, secret string) error {
	if err == nil || secret == "" {
		return err
	}
	return &redactedError{err: err, secret: secret}
}

func redactText(text string, secret string) string {
	if secret == "" {
		return text
	}
	return strings.ReplaceAll(text, secret, "[REDACTED]")
}
