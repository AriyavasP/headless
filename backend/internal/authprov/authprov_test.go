package authprov

import (
	"context"
	"errors"
	"reflect"
	"testing"
)

func TestRegistry(t *testing.T) {
	p := NewMock()
	r := NewRegistry(p)
	if got, ok := r.Get("mock"); !ok || got != p {
		t.Fatalf("Get mock = %v, %v", got, ok)
	}
	if _, ok := r.Get("nope"); ok {
		t.Fatal("expected missing")
	}
	if got := r.Names(); !reflect.DeepEqual(got, []string{"mock"}) {
		t.Fatalf("Names = %v", got)
	}
}

func TestMockExchange(t *testing.T) {
	m := NewMock()
	id, err := m.Exchange(context.Background(), "ok:sub:user@example.com:true", "v", "n", "r")
	if err != nil {
		t.Fatal(err)
	}
	if id.Subject != "sub" || id.Email != "user@example.com" || !id.EmailVerified {
		t.Fatalf("got %+v", id)
	}
	_, err = m.Exchange(context.Background(), "ok::x:true", "v", "n", "r")
	if !errors.Is(err, ErrExchange) {
		t.Fatalf("err = %v", err)
	}
}
