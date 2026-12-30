package server

import (
	"net/http"
	"strings"

	"memona/internal/memory"
)

func (a *App) userCategoriesAPI(w http.ResponseWriter, r *http.Request, userID, path string) bool {
	isMove := strings.HasPrefix(path, "notes/") && strings.HasSuffix(path, "/category")
	if path != "categories" && !isMove {
		return false
	}
	ws, err := a.auth.UserWorkspace(r.Context(), userID, r.URL.Query().Get("workspace_id"))
	if err != nil {
		a.userAccessError(w, err)
		return true
	}
	if path == "categories" && r.Method == "GET" {
		out, err := a.notes.CategoriesFor(ws.Project)
		if err != nil {
			a.noteError(w, err)
		} else {
			respond(w, 200, out)
		}
		return true
	}
	if r.Method != "POST" {
		fail(w, 405, "Metode tidak didukung.")
		return true
	}
	if isMove {
		id := strings.TrimSuffix(strings.TrimPrefix(path, "notes/"), "/category")
		page, err := a.notes.ContentContext(r.Context(), id, 0, 0, 4)
		n := page.Note
		if err != nil || n.Project != ws.Project {
			fail(w, 404, "Catatan tidak ditemukan.")
			return true
		}
		var in struct {
			ExpectedRevision int    `json:"expected_revision"`
			Category         string `json:"category"`
		}
		if decode(r, &in) != nil {
			fail(w, 400, "Jenis dan revisi diperlukan.")
			return true
		}
		n, err = a.notes.MoveCategoryFor(ws.Project, id, in.ExpectedRevision, in.Category, "user:"+userID)
		if err != nil {
			a.noteError(w, err)
		} else {
			a.audit("user:"+userID, "note.category", id)
			respond(w, 200, n)
		}
		return true
	}
	var in memory.CategoryChange
	if decode(r, &in) != nil {
		fail(w, 400, "Jenis tidak valid.")
		return true
	}
	out, err := a.notes.ApplyCategoryChange(ws.Project, in)
	if err != nil {
		a.categoryChangeError(w, in.Action, err)
	} else {
		a.audit("user:"+userID, "category."+in.Action, ws.Project)
		respond(w, 200, out)
	}
	return true
}
