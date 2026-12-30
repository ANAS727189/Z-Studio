package middlewares

import (
	"net/http/httptest"
	"testing"
)

func TestClientIdentifierCannotBeSpoofed(t *testing.T) {
	r := httptest.NewRequest("POST", "/", nil)
	r.RemoteAddr = "9.9.9.9:1234"
	r.Header.Set("X-Forwarded-For", "1.1.1.1")
	r.Header.Set("CF-Connecting-IP", "2.2.2.2")
	if got := clientIdentifier(r, ""); got != "9.9.9.9" {
		t.Errorf("without a trusted header got %q", got)
	}
	if got := clientIdentifier(r, "CF-Connecting-IP"); got != "2.2.2.2" {
		t.Errorf("with a trusted header got %q", got)
	}
}
