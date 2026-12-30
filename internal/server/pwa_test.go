package server

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestPWAEmbeddedRoutes(t *testing.T) {
	f := setup(t)
	for path, mime := range map[string]string{
		"/manifest.webmanifest": "application/manifest+json", "/sw.js": "javascript", "/offline.html": "text/html",
		"/pwa/offline.css": "text/css", "/pwa/offline.js": "javascript", "/pwa/icon.svg": "image/svg+xml",
		"/pwa/icon-192.png": "image/png", "/pwa/icon-512.png": "image/png", "/pwa/icon-maskable-512.png": "image/png", "/pwa/apple-touch-icon.png": "image/png",
	} {
		get := request(f.app, "GET", path, "", nil, "")
		if get.Code != 200 || !strings.Contains(get.Header().Get("Content-Type"), mime) {
			t.Fatalf("%s: %d %s", path, get.Code, get.Header())
		}
		if get.Header().Get("Cache-Control") != "no-store" || get.Header().Get("Content-Security-Policy") == "" || get.Header().Get("X-Content-Type-Options") != "nosniff" || len(get.Result().Cookies()) != 0 {
			t.Fatal("PWA headers changed", path)
		}
		head := request(f.app, "HEAD", path, "", nil, "")
		if head.Code != 200 || head.Body.Len() != 0 || head.Header().Get("Content-Length") != get.Header().Get("Content-Length") {
			t.Fatal("PWA HEAD", path)
		}
		if w := request(f.app, "POST", path, "", nil, ""); w.Code != http.StatusMethodNotAllowed {
			t.Fatal("PWA mutation allowed", path)
		}
	}
	manifest := request(f.app, "GET", "/manifest.webmanifest", "", nil, "")
	var value struct {
		ID, Scope, Display string
		Start              string `json:"start_url"`
	}
	if err := json.Unmarshal(manifest.Body.Bytes(), &value); err != nil || value.ID != "/" || value.Scope != "/" || value.Start != "/" || value.Display != "standalone" {
		t.Fatal("invalid manifest", err)
	}
	worker := request(f.app, "GET", "/sw.js", "", nil, "").Body.String()
	if strings.Contains(worker, "__MEMONA_OFFLINE_VERSION__") || !strings.Contains(worker, "memona-public-offline-") {
		t.Fatal("worker not versioned by build")
	}
	for _, path := range []string{"/pwa/", "/pwa/private.json", "/config.json", "/manifest.webmanifest/extra", "/sw.js/extra"} {
		if w := request(f.app, "GET", path, "", nil, ""); w.Code != http.StatusNotFound {
			t.Fatal("unexpected PWA path exposed", path, w.Code)
		}
	}
	// net/http canonicalizes dot segments; the destination remains forbidden.
	if w := request(f.app, "GET", "/pwa/../config.json", "", nil, ""); w.Code != http.StatusTemporaryRedirect || w.Header().Get("Location") != "/config.json" {
		t.Fatal("unexpected path canonicalization", w.Code)
	}
}
