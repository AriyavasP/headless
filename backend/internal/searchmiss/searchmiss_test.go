package searchmiss

import (
	"context"
	"fmt"
	"strings"
	"testing"
)

func TestMemoryNormalizeAndTop(t *testing.T) {
	m := NewMemory()
	ctx := context.Background()
	for _, term := range []string{"  Hello   World ", "HELLO world", "Other", "a@b.com", "1234567", "123456"} {
		if err := m.Record(ctx, term); err != nil {
			t.Fatal(err)
		}
	}
	items, err := m.Top(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 3 {
		t.Fatalf("len = %d, want 3: %+v", len(items), items)
	}
	if items[0].Term != "hello world" || items[0].Hits != 2 {
		t.Fatalf("first = %+v", items[0])
	}
	found := map[string]bool{}
	for _, item := range items {
		found[item.Term] = true
	}
	if !found["other"] || !found["123456"] {
		t.Fatalf("items = %+v", items)
	}
	if found["a@b.com"] || found["1234567"] {
		t.Fatalf("personal data recorded: %+v", items)
	}
}

func TestMemoryLimits(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()
	long := strings.Repeat("ก", 70)
	if err := m.Record(ctx, long); err != nil {
		t.Fatal(err)
	}
	items, err := m.Top(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || len([]rune(items[0].Term)) != 60 {
		t.Fatalf("truncated item = %+v", items)
	}

	m2 := NewMemory()
	for i := 0; i < 1001; i++ {
		if err := m2.Record(ctx, fmt.Sprintf("term-%d", i)); err != nil {
			t.Fatal(err)
		}
	}
	items, err = m2.Top(ctx, 5000)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 1000 {
		t.Fatalf("len = %d, want 1000", len(items))
	}
}
