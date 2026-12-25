package api

import (
	"testing"
	"time"
)

func TestValidBirthDate(t *testing.T) {
	now := time.Now()
	tomorrow := now.AddDate(0, 0, 1).Format("2006-01-02")
	today := now.Format("2006-01-02")

	tests := []struct {
		name  string
		input string
		want  bool
	}{
		{"valid date", "1990-05-17", true},
		{"empty string", "", false},
		{"bad format", "17/05/1990", false},
		{"impossible date", "1990-02-30", false},
		{"year 1899", "1899-12-31", false},
		{"future date", tomorrow, false},
		{"today", today, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := validBirthDate(tt.input); got != tt.want {
				t.Fatalf("validBirthDate(%q) = %v, want %v", tt.input, got, tt.want)
			}
		})
	}
}
