package server

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"memona/internal/memory"
)

// This dispatch runs only behind the existing admin session + CSRF boundary.
func (a *App) largeNotesAPI(w http.ResponseWriter, r *http.Request) bool {
	if r.URL.Path == "/api/notes/stream" && r.Method == "POST" {
		a.streamNote(w, r, "admin", "")
		return true
	}
	if r.Method != "GET" || !strings.HasPrefix(r.URL.Path, "/api/notes/") {
		return false
	}
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/notes/"), "/")
	if len(parts) == 2 && (parts[1] == "content-page" || parts[1] == "download") {
		a.noteContentAPI(w, r, parts[0], parts[1] == "download")
		return true
	}
	if len(parts) != 1 || r.URL.Query().Get("history") != "paged" {
		return false
	}
	page, err := a.notes.ContentContext(r.Context(), parts[0], 0, 0, memory.ContentPageBytes)
	if err != nil {
		a.noteError(w, err)
		return true
	}
	history, err := a.notes.HistoryPreviewContext(r.Context(), parts[0], 0, 20)
	if err != nil {
		a.noteError(w, err)
		return true
	}
	all, err := a.notes.MetadataContext(r.Context())
	if err != nil {
		a.noteError(w, err)
		return true
	}
	links, err := connectionsForContext(r.Context(), page.Note, all)
	if err != nil {
		a.noteError(w, err)
		return true
	}
	var html bytes.Buffer
	if err := renderNoteMarkdown(page.Note.Content, &html); err != nil {
		a.internal(w, err)
		return true
	}
	respond(w, 200, map[string]any{"note": noteView{Note: page.Note, Connections: links}, "html": html.String(), "history": history.Items, "history_next_before": history.Before, "content_truncated": page.Truncated, "content_next_offset": page.NextOffset, "content_bytes": page.TotalBytes, "history_previews": true})
	return true
}

func contentParameters(r *http.Request) (int, int64, int, error) {
	revision, offset, limit := 0, int64(0), memory.ContentPageBytes
	var err error
	if v := r.URL.Query().Get("revision"); v != "" {
		revision, err = strconv.Atoi(v)
		if err != nil {
			return 0, 0, 0, err
		}
	}
	if v := r.URL.Query().Get("offset"); v != "" {
		offset, err = strconv.ParseInt(v, 10, 64)
		if err != nil {
			return 0, 0, 0, err
		}
	}
	if v := r.URL.Query().Get("limit"); v != "" {
		limit, err = strconv.Atoi(v)
		if err != nil {
			return 0, 0, 0, err
		}
	}
	return revision, offset, limit, nil
}

func (a *App) noteContentAPI(w http.ResponseWriter, r *http.Request, id string, download bool) {
	revision, offset, limit, err := contentParameters(r)
	if err != nil {
		a.noteError(w, memory.ErrInvalid)
		return
	}
	page, err := a.notes.ContentContext(r.Context(), id, revision, offset, limit)
	if err != nil {
		a.noteError(w, err)
		return
	}
	if !download {
		respond(w, 200, page)
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(10 * time.Minute))
	w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="memona-%s-r%d.md"`, page.Note.ID, page.Note.Revision))
	w.Header().Set("Content-Length", strconv.FormatInt(page.TotalBytes, 10))
	if err := a.notes.WriteContentContext(r.Context(), id, page.Note.Revision, w); err != nil {
		// Do not append a JSON error to an already-started Markdown download.
		return
	}
}

type streamMetadata struct {
	memory.Input
	ID               string `json:"id,omitempty"`
	ExpectedRevision int    `json:"expected_revision,omitempty"`
	WorkspaceID      string `json:"workspace_id,omitempty"`
}

func (a *App) streamNote(w http.ResponseWriter, r *http.Request, author, project string) {
	// Auth/CSRF have already succeeded. Extend only this transfer's socket
	// deadlines; ordinary JSON/login routes keep their existing protections.
	controller := http.NewResponseController(w)
	_ = controller.SetReadDeadline(time.Now().Add(10 * time.Minute))
	_ = controller.SetWriteDeadline(time.Now().Add(11 * time.Minute))
	reader, err := r.MultipartReader()
	if err != nil {
		fail(w, 400, "Unggah multipart diperlukan.")
		return
	}
	part, err := reader.NextPart()
	if err != nil || part.FormName() != "metadata" {
		fail(w, 400, "Metadata harus menjadi bagian pertama.")
		return
	}
	data, err := io.ReadAll(io.LimitReader(part, 64<<10+1))
	if err != nil || len(data) > 64<<10 {
		fail(w, 400, "Metadata terlalu besar.")
		return
	}
	var in streamMetadata
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&in) != nil || decoder.Decode(new(any)) != io.EOF || in.Content != "" {
		a.noteError(w, memory.ErrInvalid)
		return
	}
	if project != "" {
		in.Project = project
	}
	if in.ID != "" && project != "" {
		n, err := a.notes.ContentContext(r.Context(), in.ID, 0, 0, 4)
		if err != nil || n.Note.Project != project || n.Note.Archived {
			fail(w, 404, "Catatan tidak ditemukan.")
			return
		}
	}
	part, err = reader.NextPart()
	if err != nil || part.FormName() != "content" {
		fail(w, 400, "Isi Markdown diperlukan.")
		return
	}
	// EOF of the content part must also be EOF of the multipart message, before
	// the store's commit boundary. Unexpected trailing parts cannot commit.
	body := &finalMultipartReader{reader: part, finish: func() error {
		_, e := reader.NextPart()
		if e == io.EOF {
			return nil
		}
		return errors.New("unexpected multipart part")
	}}
	n, err := a.notes.SaveStreamContext(r.Context(), in.ID, in.ExpectedRevision, in.Input, body, author)
	if err != nil {
		a.noteError(w, err)
		return
	}
	a.audit(author, "memory.stream", n.ID)
	respond(w, 200, map[string]any{"id": n.ID, "revision": n.Revision, "content_stored_full": true})
}

type finalMultipartReader struct {
	reader io.Reader
	finish func() error
}

func (r *finalMultipartReader) Read(p []byte) (int, error) {
	n, err := r.reader.Read(p)
	if err == io.EOF {
		if e := r.finish(); e != nil {
			return n, e
		}
	}
	return n, err
}
