package synonym

import (
	"reflect"
	"testing"
)

func TestExpand(t *testing.T) {
	if len(groups) != 2 {
		t.Fatalf("groups = %d, want 2", len(groups))
	}
	if got, want := Expand("ฝ้า"), []string{"ฝ้า", "จุดด่างดำ", "กระ"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("Expand(ฝ้า) = %v, want %v", got, want)
	}
	if got, want := Expand("  ฝ้า "), []string{"ฝ้า", "จุดด่างดำ", "กระ"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("Expand padded = %v, want %v", got, want)
	}
	if got, want := Expand("ตีนกา"), []string{"ตีนกา", "ริ้วรอย"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("Expand(ตีนกา) = %v, want %v", got, want)
	}
	if got, want := Expand("Unknown"), []string{"Unknown"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("Expand(Unknown) = %v, want %v", got, want)
	}
}
