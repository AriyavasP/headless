package checkoutguard

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"time"
)

const (
	LeaseTTL  = 2 * time.Minute
	ResultTTL = 10 * time.Minute
)

var ErrBusy = errors.New("checkout already in progress")
var ErrLeaseLost = errors.New("checkout lease lost")

type Record struct {
	Fingerprint string
	Response    []byte
}

type Lease interface {
	// Waited is true if Acquire found the session held by someone else at least once before obtaining the lock.
	Waited() bool
	// Previous is the last completed record for this session if it completed within ResultTTL, else nil.
	Previous() *Record
	// Complete stores rec as the session's last result and releases the lock.
	Complete(ctx context.Context, rec Record) error
	// Release frees the lock without changing the stored result. Safe to call after Complete (no-op).
	Release(ctx context.Context) error
}

type Guard interface {
	// Acquire blocks until this caller holds the lock for session, or ctx is done (then it returns ErrBusy).
	// Previous() must reflect the state at the moment the lock was obtained, so a waiter sees what the holder stored.
	Acquire(ctx context.Context, session string) (Lease, error)
}

func newHolderID() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}
