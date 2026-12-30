package server

import (
	"testing"

	"memona/internal/access"
	"memona/internal/memory"
)

func TestCategoryAdminGuards(t *testing.T) {
	f := setup(t)
	cookie, csrf := login(t, f)
	for _, path := range []string{"/api/categories", "/api/notes-clear", "/api/notes/0123456789abcdef0123456789abcdef/category"} {
		if w := request(f.app, "POST", path, `{}`, nil, ""); w.Code != 401 {
			t.Fatalf("%s auth: %d", path, w.Code)
		}
		if w := request(f.app, "POST", path, `{}`, cookie, ""); w.Code != 403 {
			t.Fatalf("%s csrf: %d", path, w.Code)
		}
	}
	if w := request(f.app, "POST", "/api/categories", `{"action":"create","id":"docs","name":"Dokumentasi"}`, cookie, csrf); w.Code != 200 {
		t.Fatalf("create: %d %s", w.Code, w.Body.String())
	}
	for _, tc := range []struct {
		body string
		code int
	}{
		{`{"action":"create","id":"guide","name":"Panduan","parent_id":"docs"}`, 200},
		{`{"action":"move","id":"docs","parent_id":"guide"}`, 400},
		{`{"action":"delete","id":"docs"}`, 409},
		{`{"action":"move","id":"guide","parent_id":""}`, 200},
	} {
		if w := request(f.app, "POST", "/api/categories", tc.body, cookie, csrf); w.Code != tc.code {
			t.Fatalf("%s: %d %s", tc.body, w.Code, w.Body.String())
		}
	}
	if w := request(f.app, "POST", "/api/notes-clear", `{"confirmation":"wrong"}`, cookie, csrf); w.Code != 400 {
		t.Fatalf("confirmation: %d", w.Code)
	}
	if w := request(f.app, "POST", "/api/notes-clear", `{"confirmation":"KOSONGKAN SEMUA MEMORI"}`, cookie, csrf); w.Code != 200 {
		t.Fatalf("clear: %d %s", w.Code, w.Body.String())
	}
	if w := request(f.app, "GET", "/api/categories", "", cookie, ""); w.Code != 200 {
		t.Fatalf("session after clear: %d", w.Code)
	}
}

func TestWorkspaceCategoryGuards(t *testing.T) {
	f := setup(t)
	a := workspaceLogin(t, f, "category-a", "category-a@example.test")
	b := workspaceLogin(t, f, "category-b", "category-b@example.test")
	ws := workspaceJSON[[]access.Workspace](t, workspaceRequest(t, f, a, "GET", "/api/user/workspaces", "", 200))[0]
	path := "/api/user/categories?workspace_id=" + ws.ID
	workspaceRequest(t, f, a, "POST", path, `{"action":"create","id":"docs","name":"Docs"}`, 200)
	wsB := workspaceJSON[[]access.Workspace](t, workspaceRequest(t, f, b, "GET", "/api/user/workspaces", "", 200))[0]
	workspaceRequest(t, f, b, "POST", "/api/user/categories?workspace_id="+wsB.ID, `{"action":"create","id":"private","name":"Private"}`, 200)
	workspaceRequest(t, f, a, "POST", path, `{"action":"create","id":"guide","name":"Guide","parent_id":"docs"}`, 200)
	workspaceRequest(t, f, a, "POST", path, `{"action":"move","id":"guide","parent_id":"private"}`, 400)
	workspaceRequest(t, f, b, "POST", path, `{"action":"move","id":"guide","parent_id":""}`, 403)
	if w := request(f.app, "POST", path, `{"action":"move","id":"guide","parent_id":""}`, a.cookie, ""); w.Code != 403 {
		t.Fatal(w.Code)
	}
	workspaceRequest(t, f, a, "POST", path, `{"action":"move","id":"guide","parent_id":""}`, 200)
	workspaceRequest(t, f, b, "GET", path, "", 403)
	n := workspaceNote(t, f, a, ws.ID, "Move fixture")
	move := "/api/user/notes/" + n.ID + "/category?workspace_id=" + ws.ID
	workspaceRequest(t, f, b, "POST", move, `{"expected_revision":1,"category":"docs"}`, 403)
	workspaceRequest(t, f, a, "POST", move, `{"expected_revision":1,"category":"docs"}`, 200)
	if w := request(f.app, "POST", move, `{}`, a.cookie, ""); w.Code != 403 {
		t.Fatal(w.Code)
	}
}

func TestMCPHubDefaultAndCategoryPreserved(t *testing.T) {
	f := setup(t)
	k, _, err := f.auth.CreateKey(access.KeyInput{Name: "hub-test", Permissions: []string{"read", "write"}, Projects: []string{"demo"}})
	if err != nil {
		t.Fatal(err)
	}
	for _, tool := range []string{"save_memory", "save_handoff"} {
		for _, op := range []string{"", "hub-operation-" + tool} {
			in := writeInput{Input: memory.Input{Project: "demo", Title: "Detailed fixture", Content: "Full rationale\nEvidence\nNext steps", Status: "unverified"}, OperationID: op}
			n, err := f.app.writeMemoryContext(t.Context(), k, tool, "", 0, in)
			if err != nil {
				t.Fatal(err)
			}
			if n.Kind != "hub" || n.CategoryID() != "hub" {
				t.Fatal(n)
			}
			if op != "" {
				replay, err := f.app.writeMemoryContext(t.Context(), k, tool, "", 0, in)
				if err != nil || replay.ID != n.ID {
					t.Fatalf("replay %v", err)
				}
			}
		}
	}
}
