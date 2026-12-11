package wporder

import (
	"context"
	"sync"
)

type Mock struct {
	mu     sync.Mutex
	orders map[int]*mockOrder
}

type mockOrder struct {
	order Order
	key   string
}

func NewMock() *Mock {
	return &Mock{
		orders: make(map[int]*mockOrder),
	}
}

func (m *Mock) Add(order Order, key string) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if m.orders == nil {
		m.orders = make(map[int]*mockOrder)
	}
	m.orders[order.ID] = &mockOrder{order: order, key: key}
}

func (m *Mock) Order(ctx context.Context, id int, key string) (Order, error) {
	if err := ctx.Err(); err != nil {
		return Order{}, ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	mo, ok := m.orders[id]
	if !ok || mo.key != key {
		return Order{}, ErrNotFound
	}
	return mo.order, nil
}

func (m *Mock) ReportPayment(ctx context.Context, id int, key string, outcome Outcome, chargeID string, amountMinor int) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", ErrUnavailable
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	mo, ok := m.orders[id]
	if !ok || mo.key != key {
		return "", ErrNotFound
	}

	switch outcome {
	case OutcomePending, OutcomePaid, OutcomeFailed:
	default:
		return "", ErrUnavailable
	}
	if amountMinor < 0 {
		return "", ErrUnavailable
	}

	if outcome == OutcomePaid {
		if amountMinor != mo.order.TotalMinor {
			return "", ErrAmountMismatch
		}
		if mo.order.ChargeID != "" && mo.order.ChargeID != chargeID {
			return "", ErrChargeMismatch
		}
	}

	if mo.order.Status == "processing" {
		return mo.order.Status, nil
	}

	switch outcome {
	case OutcomePending:
	case OutcomePaid:
		if mo.order.ChargeID == "" {
			mo.order.ChargeID = chargeID
		}
		if mo.order.Status == "pending" {
			mo.order.Status = "processing"
		}
	case OutcomeFailed:
		if mo.order.Status == "pending" {
			mo.order.Status = "failed"
		}
	}

	return mo.order.Status, nil
}

var _ Client = (*Mock)(nil)
