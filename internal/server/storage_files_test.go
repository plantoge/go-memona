package server

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"memona/internal/access"
	"memona/internal/memory"
)

func TestStorageFilesAdminOnly(t *testing.T) {
	f := setup(t)
	if w := request(f.app, "GET", "/api/storage-files", "", nil, ""); w.Code != 401 {
		t.Fatal(w.Code)
	}
	_, token, err := f.auth.CreateKey(access.KeyInput{Name: "synthetic", Permissions: []string{"read"}, Projects: []string{"*"}})
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("GET", "http://localhost/api/storage-files", nil)
	r.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	f.app.ServeHTTP(w, r)
	if w.Code != 401 {
		t.Fatal("bearer exposed server paths", w.Code)
	}
	c, csrf := login(t, f)
	n := makeNote(t, f, "demo", "fact", "PRIVATE_INVENTORY_TITLE", nil)
	w = request(f.app, "GET", "/api/storage-files", "", c, "")
	var report memory.StorageFiles
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &report) != nil || len(report.Files) != 1 || !strings.HasSuffix(report.Files[0].Path, "/000001.md") || report.NotesDirectory == "" {
		t.Fatal(w.Code, w.Body.String())
	}
	if strings.Contains(w.Body.String(), n.Title) || strings.Contains(w.Body.String(), n.Content) {
		t.Fatal("inventory exposes content")
	}
	if w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("inventory cached")
	}
	r = httptest.NewRequest("GET", "http://localhost/api/storage-files", nil)
	r.AddCookie(c)
	r.Header.Set("Origin", "https://attacker.example")
	w = httptest.NewRecorder()
	f.app.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("cross-origin inventory allowed", w.Code)
	}
	if w := request(f.app, "GET", "/api/storage-files?cursor=..%2Fsecret", "", c, ""); w.Code != 400 {
		t.Fatal(w.Code)
	}
	if w := request(f.app, "POST", "/api/storage-files", "{}", c, csrf); w.Code != 404 {
		t.Fatal(w.Code)
	}
	f.notes.Close()
	if w := request(f.app, "GET", "/api/storage-files", "", c, ""); w.Code != 500 || strings.Contains(w.Body.String(), "closed") {
		t.Fatal(w.Code)
	}
}
