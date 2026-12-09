package collected

import (
	"context"
	"fmt"
	"reflect"
	"testing"
)

func TestValidCode(t *testing.T) {
	long := ""
	for i := 0; i < 64; i++ {
		long += "a"
	}
	tests := []struct {
		code string
		want bool
	}{
		{"ABC123", true},
		{"abc-def_123", true},
		{"A", true},
		{"", false},
		{"bad\ncode", false},
		{"SAVE 100", true},
		{"bad!", true},
		{long, true},
		{long + "a", false},
	}
	for _, tt := range tests {
		if got := ValidCode(tt.code); got != tt.want {
			t.Fatalf("ValidCode(%q) = %v, want %v", tt.code, got, tt.want)
		}
	}
}

func TestMemoryListEmpty(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()
	got, err := m.List(ctx, 99)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 0 {
		t.Fatalf("List = %v, want empty", got)
	}
}

func TestMemoryAddList(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()

	if err := m.Add(ctx, 1, []string{"A", "B", "C"}); err != nil {
		t.Fatal(err)
	}
	got, err := m.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"C", "B", "A"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("List = %v, want %v", got, want)
	}
}

func TestMemoryDedupeAndInvalid(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()

	if err := m.Add(ctx, 1, []string{"A", "A", "bad\ncode", "B"}); err != nil {
		t.Fatal(err)
	}
	if err := m.Add(ctx, 1, []string{"B", "C"}); err != nil {
		t.Fatal(err)
	}
	got, err := m.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"C", "B", "A"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("List = %v, want %v", got, want)
	}
}

func TestMemoryLimit(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()

	codes := make([]string, MaxItems+10)
	for i := range codes {
		codes[i] = fmt.Sprintf("CODE%d", i)
	}
	if err := m.Add(ctx, 1, codes); err != nil {
		t.Fatal(err)
	}
	got, err := m.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != MaxItems {
		t.Fatalf("len = %d, want %d", len(got), MaxItems)
	}
	if got[0] != fmt.Sprintf("CODE%d", MaxItems-1) {
		t.Fatalf("first = %q", got[0])
	}
}

func TestMemoryIsolation(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()

	if err := m.Add(ctx, 1, []string{"A"}); err != nil {
		t.Fatal(err)
	}
	if err := m.Add(ctx, 2, []string{"B"}); err != nil {
		t.Fatal(err)
	}

	got1, err := m.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"A"}; !reflect.DeepEqual(got1, want) {
		t.Fatalf("user1 = %v, want %v", got1, want)
	}

	got2, err := m.List(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"B"}; !reflect.DeepEqual(got2, want) {
		t.Fatalf("user2 = %v, want %v", got2, want)
	}
}
