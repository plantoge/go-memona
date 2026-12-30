package server

import (
	"errors"
	"net/http"
	"strings"

	"memona/internal/memory"
)

func (a *App) categoryChangeError(w http.ResponseWriter, action string, err error) {
	switch {
	case errors.Is(err, memory.ErrInvalid):
		fail(w, 400, "Jenis atau induk tujuan tidak valid.")
	case errors.Is(err, memory.ErrNotFound):
		fail(w, 404, "Jenis tidak ditemukan.")
	case errors.Is(err, memory.ErrConflict) && action == "delete":
		fail(w, 409, "Jenis masih memiliki turunan, catatan, atau arsip.")
	case errors.Is(err, memory.ErrConflict):
		fail(w, 409, "Jenis sudah ada atau kapasitas penyimpanan jenis telah tercapai.")
	default:
		a.noteError(w, err)
	}
}

// Dashboard-only organization: MCP has no category mutation tool.
func (a *App) categoriesAPI(w http.ResponseWriter, r *http.Request) bool {
	if r.URL.Path == "/api/categories" {
		if r.Method == "GET" {
			out, err := a.notes.CategoriesFor("")
			if err != nil {
				a.noteError(w, err)
			} else {
				respond(w, 200, out)
			}
			return true
		}
		if r.Method == "POST" {
			var in memory.CategoryChange
			if decode(r, &in) != nil {
				fail(w, 400, "Jenis tidak valid.")
				return true
			}
			out, err := a.notes.ApplyCategoryChange("", in)
			if err != nil {
				a.categoryChangeError(w, in.Action, err)
			} else {
				a.audit("admin", "category."+in.Action, in.ID)
				respond(w, 200, out)
			}
			return true
		}
	}
	if r.URL.Path == "/api/notes-clear" && r.Method == "POST" {
		var in struct {
			Confirmation string `json:"confirmation"`
		}
		if decode(r, &in) != nil || in.Confirmation != "KOSONGKAN SEMUA MEMORI" {
			fail(w, 400, "Konfirmasi pengosongan diperlukan.")
			return true
		}
		_, err := a.notes.ClearNotes()
		if err != nil {
			a.noteError(w, err)
		} else {
			a.audit("admin", "notes.clear", "all-notes")
			respond(w, 200, map[string]bool{"deleted": true})
		}
		return true
	}
	if strings.HasPrefix(r.URL.Path, "/api/notes/") && strings.HasSuffix(r.URL.Path, "/category") && r.Method == "POST" {
		id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/api/notes/"), "/category")
		var in struct {
			ExpectedRevision int    `json:"expected_revision"`
			Category         string `json:"category"`
		}
		if decode(r, &in) != nil {
			fail(w, 400, "Jenis dan revisi diperlukan.")
			return true
		}
		n, err := a.notes.MoveCategory(id, in.ExpectedRevision, in.Category, "admin")
		if err != nil {
			a.noteError(w, err)
		} else {
			a.audit("admin", "note.category", id)
			respond(w, 200, n)
		}
		return true
	}
	return false
}
