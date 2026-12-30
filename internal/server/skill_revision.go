package server

import (
	"memona/internal/memory"
	"net/http"
	"strings"
)

// Copy historical content into a fresh draft. Current relationships remain
// untouched; publication is a separate existing admin action after review.
func (a *App) skillRevisionAPI(w http.ResponseWriter, r *http.Request) bool {
	if r.Method != http.MethodPost || !strings.HasPrefix(r.URL.Path, "/api/notes/") || !strings.HasSuffix(r.URL.Path, "/restore-skill-content") {
		return false
	}
	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/api/notes/"), "/restore-skill-content")
	var in struct {
		Expected int `json:"expected_revision"`
		Source   int `json:"source_revision"`
	}
	if decode(r, &in) != nil || in.Expected < 1 || in.Source < 1 || in.Source > in.Expected {
		fail(w, 400, "Revisi sumber dan revisi terbaru diperlukan.")
		return true
	}
	page, err := a.notes.ContentContext(r.Context(), id, 0, 0, 4)
	latest := page.Note
	if err != nil {
		a.noteError(w, err)
		return true
	}
	if latest.Kind != "skill" || latest.Archived || latest.Revision != in.Expected {
		a.noteError(w, memory.ErrConflict)
		return true
	}
	n, err := a.notes.RestoreSkillContentContext(r.Context(), id, in.Expected, in.Source, "admin")
	if err != nil {
		a.noteError(w, err)
		return true
	}
	a.audit("admin", "skill.restore-content", id)
	if n.Content == "" {
		respond(w, 201, fullContentReceipt{n.ID, n.Revision, true})
	} else {
		respond(w, 201, n)
	}
	return true
}
