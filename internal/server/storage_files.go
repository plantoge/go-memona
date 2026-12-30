package server

import (
	"errors"
	"net/http"

	"memona/internal/memory"
)

func (a *App) storageFilesAPI(w http.ResponseWriter, r *http.Request) {
	report, err := a.notes.Files(r.Context(), r.URL.Query().Get("cursor"))
	if errors.Is(err, memory.ErrInspectBusy) {
		w.Header().Set("Retry-After", "5")
		fail(w, 503, "Penyimpanan sibuk. Coba lagi setelah beberapa saat.")
		return
	}
	if err != nil {
		a.noteError(w, err)
		return
	}
	respond(w, 200, report)
}
