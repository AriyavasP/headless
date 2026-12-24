package main

import (
	"reflect"
	"strings"
	"testing"
)

func TestIsInternalHost(t *testing.T) {
	cases := []struct {
		name string
		host string
		want bool
	}{
		{name: "localhost", host: "localhost", want: true},
		{name: "ipv4 loopback", host: "127.0.0.1", want: true},
		{name: "ipv6 loopback", host: "::1", want: true},
		{name: "docker service", host: "rea-dev-web", want: true},
		{name: "single label", host: "wordpress", want: true},
		{name: "uppercase single label", host: "WEB1", want: true},
		{name: "empty", host: "", want: false},
		{name: "domain", host: "www.1577shop.co.th", want: false},
		{name: "subdomain", host: "wp-dev.1577shop.net", want: false},
		{name: "private ip", host: "10.0.0.5", want: false},
		{name: "public ip", host: "8.8.8.8", want: false},
		{name: "leading hyphen", host: "-bad", want: false},
		{name: "trailing hyphen", host: "bad-", want: false},
		{name: "underscore", host: "has_underscore", want: false},
		{name: "64 char label", host: strings.Repeat("a", 64), want: false},
	}
	for _, tt := range cases {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			if got := isInternalHost(tt.host); got != tt.want {
				t.Errorf("isInternalHost(%q) = %v, want %v", tt.host, got, tt.want)
			}
		})
	}
}

func TestSecureTransport(t *testing.T) {
	cases := []struct {
		name string
		base string
		want bool
	}{
		{name: "https domain", base: "https://www.1577shop.co.th", want: true},
		{name: "http localhost", base: "http://localhost:8081", want: true},
		{name: "http ipv4 loopback", base: "http://127.0.0.1:8081", want: true},
		{name: "http docker service", base: "http://rea-dev-web", want: true},
		{name: "http docker service with port", base: "http://rea-dev-web:80", want: true},
		{name: "http domain", base: "http://www.1577shop.co.th", want: false},
		{name: "http private ip", base: "http://10.0.0.5", want: false},
		{name: "http subdomain", base: "http://wp-dev.1577shop.net", want: false},
		{name: "invalid url", base: "::not a url", want: false},
	}
	for _, tt := range cases {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			if got := secureTransport(tt.base); got != tt.want {
				t.Errorf("secureTransport(%q) = %v, want %v", tt.base, got, tt.want)
			}
		})
	}
}

func TestGuestOTPMockAllowed(t *testing.T) {
	cases := []struct {
		name       string
		wooBaseURL string
		want       bool
	}{
		{name: "mock upstream", wooBaseURL: "", want: true},
		{name: "http localhost", wooBaseURL: "http://localhost:8081", want: true},
		{name: "http docker service", wooBaseURL: "http://rea-dev-web", want: true},
		{name: "https domain", wooBaseURL: "https://www.1577shop.co.th", want: false},
		{name: "http subdomain", wooBaseURL: "http://wp-dev.1577shop.net", want: false},
	}
	for _, tt := range cases {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			if got := guestOTPMockAllowed(tt.wooBaseURL); got != tt.want {
				t.Errorf("guestOTPMockAllowed(%q) = %v, want %v", tt.wooBaseURL, got, tt.want)
			}
		})
	}
}

func TestSocketOrigins(t *testing.T) {
	cases := []struct {
		name         string
		wooBaseURL   string
		urls         []string
		wantExact    []string
		wantContains []string
	}{
		{
			name:         "loopback adds localhost origin",
			wooBaseURL:   "http://localhost:8081",
			urls:         []string{"https://dev.1577shop.net"},
			wantContains: []string{"localhost:3000", "dev.1577shop.net"},
		},
		{
			name:       "internal service does not add localhost origin",
			wooBaseURL: "http://rea-dev-web",
			urls:       []string{"https://dev.1577shop.net"},
			wantExact:  []string{"dev.1577shop.net"},
		},
		{
			name:       "https woo does not add localhost origin",
			wooBaseURL: "https://www.1577shop.co.th",
			urls:       []string{"https://www.1577shop.co.th"},
			wantExact:  []string{"www.1577shop.co.th"},
		},
	}
	for _, tt := range cases {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			got := socketOrigins(tt.wooBaseURL, tt.urls...)
			if tt.wantExact != nil {
				if !reflect.DeepEqual(got, tt.wantExact) {
					t.Errorf("socketOrigins(%q, %q) = %v, want %v", tt.wooBaseURL, tt.urls, got, tt.wantExact)
				}
				return
			}
			for _, want := range tt.wantContains {
				if !containsString(got, want) {
					t.Errorf("socketOrigins(%q, %q) = %v, want it to contain %q", tt.wooBaseURL, tt.urls, got, want)
				}
			}
		})
	}
}

func containsString(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}
