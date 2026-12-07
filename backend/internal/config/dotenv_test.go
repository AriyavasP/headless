package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestParseEnvLine(t *testing.T) {
	cases := []struct {
		in, key, val string
		ok           bool
	}{
		{"A=1", "A", "1", true},
		{"  export B = two words ", "B", "two words", true},
		{`C="quoted # not a comment"`, "C", "quoted # not a comment", true},
		{"D='single'", "D", "single", true},
		{"E=value # trailing comment", "E", "value", true},
		{"F=", "F", "", true},
		{"URL=postgres://u:p@h:5432/db?sslmode=disable", "URL", "postgres://u:p@h:5432/db?sslmode=disable", true},
		{"# comment", "", "", false},
		{"", "", "", false},
		{"no equals sign", "", "", false},
	}
	for _, c := range cases {
		key, val, ok := parseEnvLine(c.in)
		if key != c.key || val != c.val || ok != c.ok {
			t.Errorf("%q: got (%q, %q, %v), want (%q, %q, %v)", c.in, key, val, ok, c.key, c.val, c.ok)
		}
	}
}

func TestLoadDotEnvPrecedence(t *testing.T) {
	dir := t.TempDir()
	first := filepath.Join(dir, "backend.env")
	second := filepath.Join(dir, "root.env")
	os.WriteFile(first, []byte("DOTENV_T_A=from-first\nDOTENV_T_REAL=from-file\n"), 0o600)
	os.WriteFile(second, []byte("DOTENV_T_A=from-second\nDOTENV_T_B=from-second\n"), 0o600)
	t.Setenv("DOTENV_T_REAL", "from-real-env")
	t.Setenv("DOTENV_T_A", "") // registers cleanup; unset below so the loader may set it
	os.Unsetenv("DOTENV_T_A")
	t.Cleanup(func() { os.Unsetenv("DOTENV_T_A"); os.Unsetenv("DOTENV_T_B") })

	loaded, err := LoadDotEnv(first, filepath.Join(dir, "missing.env"), second)
	if err != nil {
		t.Fatal(err)
	}
	if len(loaded) != 2 {
		t.Errorf("loaded %v, want the two existing files", loaded)
	}
	for key, want := range map[string]string{
		"DOTENV_T_A":    "from-first",    // first file beats later ones
		"DOTENV_T_B":    "from-second",   // later file fills the gaps
		"DOTENV_T_REAL": "from-real-env", // a real environment variable always wins
	} {
		if got := os.Getenv(key); got != want {
			t.Errorf("%s = %q, want %q", key, got, want)
		}
	}
}
