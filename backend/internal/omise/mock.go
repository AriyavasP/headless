package omise

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"
)

type Mock struct {
	mu      sync.Mutex
	charges map[string]Charge
	nextID  uint64
}

var _ Client = (*Mock)(nil)

func NewMock() *Mock {
	return &Mock{
		charges: make(map[string]Charge),
	}
}

func (m *Mock) CreateCharge(_ context.Context, req ChargeRequest) (Charge, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if m.charges == nil {
		m.charges = make(map[string]Charge)
	}

	m.nextID++
	id := fmt.Sprintf("chrg_test_mock%04d", m.nextID)

	currency := req.Currency
	if currency == "" {
		currency = "thb"
	}

	charge := Charge{
		ID:       id,
		Status:   "pending",
		Amount:   req.Amount,
		Currency: currency,
		Metadata: cloneMetadata(req.Metadata),
	}

	switch {
	case req.Card != "":
		switch {
		case strings.HasPrefix(req.Card, "tokn_test_success"):
			charge.Status = "successful"
			charge.Paid = true
		case strings.HasPrefix(req.Card, "tokn_test_fail"):
			charge.Status = "failed"
			charge.FailureCode = "insufficient_fund"
		case strings.HasPrefix(req.Card, "tokn_test_3ds"):
			charge.Status = "pending"
			charge.AuthorizeURI = mockAuthorizeURI(id)
		}
	case req.SourceType != "":
		charge.Source.Type = req.SourceType
		charge.Status = "pending"
		if req.SourceType == "promptpay" {
			charge.Source.ScannableImageURL = "https://example.test/qr/" + id + ".svg"
			charge.ExpiresAt = time.Now().Add(15 * time.Minute).UTC().Format(time.RFC3339)
		} else {
			charge.AuthorizeURI = mockAuthorizeURI(id)
		}
	}

	m.charges[id] = cloneCharge(charge)
	return cloneCharge(charge), nil
}

func (m *Mock) GetCharge(_ context.Context, id string) (Charge, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	charge, ok := m.charges[id]
	if !ok {
		return Charge{}, ErrNotFound
	}
	return cloneCharge(charge), nil
}

func (m *Mock) SetStatus(id, status string) {
	m.mu.Lock()
	defer m.mu.Unlock()

	charge, ok := m.charges[id]
	if !ok {
		return
	}

	charge.Status = status
	charge.Paid = status == "successful"
	m.charges[id] = charge
}

func mockAuthorizeURI(id string) string {
	return "https://example.test/authorize/" + id
}

func cloneCharge(charge Charge) Charge {
	charge.Metadata = cloneMetadata(charge.Metadata)
	return charge
}

func cloneMetadata(metadata map[string]string) map[string]string {
	if metadata == nil {
		return nil
	}

	cloned := make(map[string]string, len(metadata))
	for key, value := range metadata {
		cloned[key] = value
	}
	return cloned
}
