package db

import "testing"

func TestMigrationsAreOrderedAndWellNamed(t *testing.T) {
	list, err := migrations()
	if err != nil {
		t.Fatal(err)
	}
	if len(list) == 0 {
		t.Fatal("no migrations embedded")
	}
	for i, m := range list {
		if m.sql == "" {
			t.Errorf("%s is empty", m.version)
		}
		if i > 0 && list[i-1].version >= m.version {
			t.Errorf("not strictly ordered: %s then %s", list[i-1].version, m.version)
		}
	}
}
