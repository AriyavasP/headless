package api

import (
	"net/url"
	"strings"
)

func checkoutStorefrontRedirectURL(raw, wooBaseURL string) string {
	safe := checkoutSafeRedirectURL(raw, wooBaseURL)
	if safe == "" {
		return ""
	}
	u, err := url.Parse(safe)
	if err != nil || u.Host == "" {
		return safe
	}
	base, err := url.Parse(wooBaseURL)
	if err != nil || base.Host == "" || !strings.EqualFold(u.Host, base.Host) {
		return safe
	}
	segments := strings.Split(u.Path, "/")
	for i, segment := range segments {
		if segment == "order-received" && i+1 < len(segments) && checkoutDigitsOnly(segments[i+1]) {
			return ""
		}
	}
	for _, value := range u.Query()["order-received"] {
		if checkoutDigitsOnly(value) {
			return ""
		}
	}
	return safe
}

func checkoutDigitsOnly(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}
