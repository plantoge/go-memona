package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPublicRootCrossSiteNavigation(t *testing.T) {
	f := setup(t)
	for _, path := range []string{"/", "/?from=external"} {
		r := httptest.NewRequest(http.MethodGet, "http://localhost"+path, nil)
		r.Header.Set("Sec-Fetch-Site", "cross-site")
		r.Header.Set("Sec-Fetch-Mode", "navigate")
		r.Header.Set("Sec-Fetch-Dest", "document")
		w := httptest.NewRecorder()
		f.app.ServeHTTP(w, r)
		if w.Code != http.StatusOK || !strings.Contains(w.Header().Get("Content-Type"), "text/html") || !strings.Contains(w.Body.String(), `data-dashboard="admin"`) {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
		if len(w.Result().Cookies()) != 0 || w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("X-Frame-Options") != "DENY" || w.Header().Get("Content-Security-Policy") == "" {
			t.Fatal("public navigation changed cookies or security headers")
		}
	}
	// Opening the public HTML shell does not create an authenticated session.
	if w := request(f.app, "GET", "/api/notes", "", nil, ""); w.Code != http.StatusUnauthorized {
		t.Fatal("root navigation bypassed API authentication", w.Code)
	}
}

func TestPublicRootNavigationExceptionIsNarrow(t *testing.T) {
	f := setup(t)
	for _, tc := range []struct {
		name, method, path, mode, dest, origin, host string
	}{
		{name: "missing metadata", method: "GET", path: "/"},
		{name: "fetch", method: "GET", path: "/", mode: "cors", dest: "empty"},
		{name: "iframe", method: "GET", path: "/", mode: "navigate", dest: "iframe"},
		{name: "embed", method: "GET", path: "/", mode: "navigate", dest: "object"},
		{name: "post", method: "POST", path: "/", mode: "navigate", dest: "document"},
		{name: "head", method: "HEAD", path: "/", mode: "navigate", dest: "document"},
		{name: "api", method: "GET", path: "/api/notes", mode: "navigate", dest: "document"},
		{name: "login", method: "POST", path: "/api/login", mode: "navigate", dest: "document"},
		{name: "mcp", method: "GET", path: "/mcp", mode: "navigate", dest: "document"},
		{name: "mcp post", method: "POST", path: "/mcp", mode: "navigate", dest: "document"},
		{name: "workspace", method: "GET", path: "/workspace", mode: "navigate", dest: "document"},
		{name: "index alias", method: "GET", path: "/index.html", mode: "navigate", dest: "document"},
		{name: "other origin", method: "GET", path: "/", mode: "navigate", dest: "document", origin: "https://other.example"},
		{name: "null origin", method: "GET", path: "/", mode: "navigate", dest: "document", origin: "null"},
		{name: "same origin header", method: "GET", path: "/", mode: "navigate", dest: "document", origin: "http://localhost"},
		{name: "other host", method: "GET", path: "/", mode: "navigate", dest: "document", host: "other.example"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "http://localhost"+tc.path, nil)
			r.Header.Set("Sec-Fetch-Site", "cross-site")
			r.Header.Set("Sec-Fetch-Mode", tc.mode)
			r.Header.Set("Sec-Fetch-Dest", tc.dest)
			if tc.origin != "" {
				r.Header.Set("Origin", tc.origin)
			}
			if tc.host != "" {
				r.Host = tc.host
			}
			w := httptest.NewRecorder()
			f.app.ServeHTTP(w, r)
			if w.Code != http.StatusForbidden {
				t.Fatalf("expected denial, got %d %s", w.Code, w.Body.String())
			}
		})
	}
}
