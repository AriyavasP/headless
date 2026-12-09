package wishlist

import (
	"context"
	"reflect"
	"testing"
)

func TestMemoryAddDedupeAndOrdering(t *testing.T) {
	ctx := context.Background()
	st := NewMemory()

	if err := st.Add(ctx, 1, []int64{1, 2, 2, 0, -1, 3}); err != nil {
		t.Fatal(err)
	}

	got, err := st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	want := []int64{3, 2, 1}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("List = %v, want %v", got, want)
	}

	if err := st.Add(ctx, 1, []int64{2, 4}); err != nil {
		t.Fatal(err)
	}

	got, err = st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	want = []int64{4, 3, 2, 1}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("List = %v, want %v", got, want)
	}
}

func TestMemoryMaxItems(t *testing.T) {
	ctx := context.Background()
	st := NewMemory()

	ids := make([]int64, MaxItems+50)
	for i := range ids {
		ids[i] = int64(i + 1)
	}

	if err := st.Add(ctx, 1, ids); err != nil {
		t.Fatal(err)
	}

	got, err := st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != MaxItems {
		t.Fatalf("len = %d, want %d", len(got), MaxItems)
	}
	if got[0] != int64(MaxItems) || got[len(got)-1] != 1 {
		t.Fatalf("unexpected order: first %d last %d", got[0], got[len(got)-1])
	}

	if err := st.Add(ctx, 1, []int64{999}); err != nil {
		t.Fatal(err)
	}
	got, err = st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != MaxItems || got[0] != int64(MaxItems) {
		t.Fatalf("limit not enforced: len %d first %d", len(got), got[0])
	}

	if err := st.Remove(ctx, 1, 1); err != nil {
		t.Fatal(err)
	}
	if err := st.Add(ctx, 1, []int64{999}); err != nil {
		t.Fatal(err)
	}
	got, err = st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != MaxItems || got[0] != 999 {
		t.Fatalf("after remove add: len %d first %d", len(got), got[0])
	}
}

func TestMemoryRemoveAndIsolation(t *testing.T) {
	ctx := context.Background()
	st := NewMemory()

	if err := st.Add(ctx, 1, []int64{1, 2}); err != nil {
		t.Fatal(err)
	}
	if err := st.Add(ctx, 2, []int64{3}); err != nil {
		t.Fatal(err)
	}

	if err := st.Remove(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}

	got1, err := st.List(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	want1 := []int64{1}
	if !reflect.DeepEqual(got1, want1) {
		t.Fatalf("user 1 List = %v, want %v", got1, want1)
	}

	got2, err := st.List(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	want2 := []int64{3}
	if !reflect.DeepEqual(got2, want2) {
		t.Fatalf("user 2 List = %v, want %v", got2, want2)
	}

	if err := st.Remove(ctx, 2, 3); err != nil {
		t.Fatal(err)
	}
	got2, err = st.List(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(got2) != 0 {
		t.Fatalf("user 2 List = %v, want empty", got2)
	}
}
