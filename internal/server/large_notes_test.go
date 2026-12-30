package server

import (
	"bytes"
	"encoding/json"
	"memona/internal/access"
	"memona/internal/memory"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestFullContentHTTPStreamPreviewDownloadAndGuards(t *testing.T) {
	f := setup(t)
	cookie, csrf := login(t, f)
	body := strings.Repeat("é漢🙂 full Markdown\n", 100000) + "keyword_at_tail"
	metadata := `{"project":"demo","kind":"hub","title":"Full fixture","content":"","status":"unverified","source":"synthetic"}`
	build := func(extra bool) ([]byte, string) {
		var buf bytes.Buffer
		writer := multipart.NewWriter(&buf)
		part, _ := writer.CreateFormField("metadata")
		part.Write([]byte(metadata))
		part, _ = writer.CreateFormFile("content", "full.md")
		part.Write([]byte(body))
		if extra {
			p, _ := writer.CreateFormField("extra")
			p.Write([]byte("invalid"))
		}
		writer.Close()
		return buf.Bytes(), writer.FormDataContentType()
	}
	data, contentType := build(false)
	send := func(cookie *http.Cookie, csrf string, extra bool) *httptest.ResponseRecorder {
		payload, ct := data, contentType
		if extra {
			payload, ct = build(true)
		}
		r := httptest.NewRequest("POST", "http://localhost/api/notes/stream", bytes.NewReader(payload))
		r.Header.Set("Content-Type", ct)
		if cookie != nil {
			r.AddCookie(cookie)
		}
		r.Header.Set("X-CSRF-Token", csrf)
		w := httptest.NewRecorder()
		f.app.ServeHTTP(w, r)
		return w
	}
	if w := send(nil, "", false); w.Code != 401 {
		t.Fatal("unauthenticated stream", w.Code)
	}
	if w := send(cookie, "", false); w.Code != 403 {
		t.Fatal("CSRF stream", w.Code)
	}
	if w := send(cookie, csrf, true); w.Code == 200 {
		t.Fatal("trailing part committed")
	}
	w := send(cookie, csrf, false)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var receipt fullContentReceipt
	if json.Unmarshal(w.Body.Bytes(), &receipt) != nil || !receipt.ContentStoredFull {
		t.Fatal("missing full receipt")
	}
	n, err := f.notes.Get(receipt.ID)
	if err != nil || n.Content != body {
		t.Fatal("stream body differs", err)
	}
	w = request(f.app, "GET", "/api/notes/"+n.ID+"?history=paged", "", cookie, "")
	var detail struct {
		Note      memory.Note   `json:"note"`
		Truncated bool          `json:"content_truncated"`
		History   []memory.Note `json:"history"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &detail) != nil || !detail.Truncated || len(detail.Note.Content) > 65536 || len(detail.History[0].Content) > 16000 {
		t.Fatal("preview unbounded", w.Code)
	}
	w = request(f.app, "GET", "/api/notes/"+n.ID+"/download?revision=1", "", cookie, "")
	if w.Code != 200 || w.Body.String() != body || !strings.Contains(w.Header().Get("Content-Disposition"), "attachment") {
		t.Fatal("download incomplete", w.Code)
	}
	w = request(f.app, "GET", "/api/notes?q=keyword_at_tail", "", cookie, "")
	if w.Code != 200 || !strings.Contains(w.Body.String(), n.ID) {
		t.Fatal("tail not searchable", w.Code, w.Body.String())
	}
	all, err := f.notes.List()
	if err != nil || len(all) != 1 {
		t.Fatal("failed multipart created note", err)
	}
}

func TestFullContentMCPPagingAndChunkUpload(t *testing.T) {
	f := setup(t)
	ts := httptest.NewUnstartedServer(nil)
	app, err := New(Config{Listen: "127.0.0.1:8765", PublicURL: "http://" + ts.Listener.Addr().String()}, f.auth, f.notes)
	if err != nil {
		t.Fatal(err)
	}
	ts.Config.Handler = app
	ts.Start()
	defer ts.Close()
	_, token, err := f.auth.CreateKey(access.KeyInput{Name: "full-fixture", Permissions: []string{"read", "write"}, Projects: []string{"demo"}})
	if err != nil {
		t.Fatal(err)
	}
	session := connect(t, ts.URL, token)
	start := call(t, session, "begin_memory_upload", map[string]any{"project": "demo", "kind": "hub", "title": "Full MCP", "content": "", "status": "unverified", "source": "synthetic"})
	if start.IsError {
		t.Fatal(resultText(t, start))
	}
	var state memory.UploadState
	json.Unmarshal([]byte(resultText(t, start)), &state)
	chunk := strings.Repeat("é漢🙂\n", 6000)
	var offset int64
	for i := 0; i < 3; i++ {
		r := call(t, session, "append_memory_upload", map[string]any{"upload_id": state.UploadID, "offset": offset, "content": chunk})
		if r.IsError {
			t.Fatal(resultText(t, r))
		}
		json.Unmarshal([]byte(resultText(t, r)), &state)
		offset = state.NextOffset
	}
	committed := call(t, session, "commit_memory_upload", map[string]any{"upload_id": state.UploadID})
	if committed.IsError {
		t.Fatal(resultText(t, committed))
	}
	var receipt fullContentReceipt
	json.Unmarshal([]byte(resultText(t, committed)), &receipt)
	var joined strings.Builder
	offset = 0
	for {
		r := call(t, session, "read_memory", map[string]any{"id": receipt.ID, "revision": receipt.Revision, "offset": offset})
		if r.IsError {
			t.Fatal(resultText(t, r))
		}
		var view noteView
		if err := json.Unmarshal([]byte(resultText(t, r)), &view); err != nil {
			t.Fatal(err)
		}
		joined.WriteString(view.Content)
		offset = view.NextOffset
		if !view.ContentTruncated {
			break
		}
	}
	if joined.String() != strings.Repeat(chunk, 3) {
		t.Fatal("MCP paged content differs")
	}
	full := strings.Repeat("é漢🙂\n", 10000)
	saved := call(t, session, "save_memory", map[string]any{"project": "demo", "kind": "hub", "title": "JSON full", "content": full, "status": "unverified", "source": "synthetic"})
	if saved.IsError {
		t.Fatal(resultText(t, saved))
	}
	var response writeResult
	if err := json.Unmarshal([]byte(resultText(t, saved)), &response); err != nil || !response.ContentStoredFull || !response.ContentOmitted || response.Content != "" {
		t.Fatal("large write response not bounded", err)
	}
	stored, err := f.notes.Get(response.ID)
	if err != nil || stored.Content != full {
		t.Fatal("JSON full body lost", err)
	}
}

func TestFullContentWorkspaceStreamingIsolation(t *testing.T) {
	f := setup(t)
	alice := workspaceLogin(t, f, "full-alice", "full-alice@example.test")
	bob := workspaceLogin(t, f, "full-bob", "full-bob@example.test")
	aws := workspaceJSON[[]access.Workspace](t, workspaceRequest(t, f, alice, "GET", "/api/user/workspaces", "", 200))[0]
	bws := workspaceJSON[[]access.Workspace](t, workspaceRequest(t, f, bob, "GET", "/api/user/workspaces", "", 200))[0]
	body := strings.Repeat("Full workspace é漢🙂\n", 10000)
	send := func(user workspaceTestUser, ws string, metadata map[string]any) *httptest.ResponseRecorder {
		var buf bytes.Buffer
		writer := multipart.NewWriter(&buf)
		part, _ := writer.CreateFormField("metadata")
		encoded, _ := json.Marshal(metadata)
		part.Write(encoded)
		part, _ = writer.CreateFormFile("content", "full.md")
		part.Write([]byte(body))
		writer.Close()
		r := httptest.NewRequest("POST", "http://localhost/api/user/notes/stream?workspace_id="+ws, &buf)
		r.Header.Set("Content-Type", writer.FormDataContentType())
		r.AddCookie(user.cookie)
		r.Header.Set("X-CSRF-Token", user.csrf)
		w := httptest.NewRecorder()
		f.app.ServeHTTP(w, r)
		return w
	}
	metadata := map[string]any{"project": bws.Project, "kind": "hub", "title": "Full workspace", "content": "", "status": "unverified", "source": "synthetic"}
	if w := send(alice, bws.ID, metadata); w.Code != 403 {
		t.Fatal("foreign membership accepted", w.Code)
	}
	w := send(alice, aws.ID, metadata)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var receipt fullContentReceipt
	json.Unmarshal(w.Body.Bytes(), &receipt)
	n, err := f.notes.Get(receipt.ID)
	if err != nil || n.Content != body || n.Project != aws.Project {
		t.Fatal("workspace body/scope differs", err)
	}
	for _, suffix := range []string{"content-page", "download"} {
		workspaceRequest(t, f, bob, "GET", "/api/user/notes/"+n.ID+"/"+suffix+"?workspace_id="+bws.ID, "", 404)
	}
	metadata["id"], metadata["expected_revision"] = n.ID, 1
	if w := send(bob, bws.ID, metadata); w.Code != 404 {
		t.Fatal("foreign stream revise accepted", w.Code)
	}
	w = workspaceRequest(t, f, alice, "GET", "/api/user/notes/"+n.ID+"/download?workspace_id="+aws.ID, "", 200)
	if w.Body.String() != body {
		t.Fatal("workspace download differs")
	}
}
