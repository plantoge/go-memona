package memory

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestStorageFilesReadOnlyHistoryPagination(t *testing.T) {
	s, root := openTestStore(t)
	n, err := s.Create(fixtureInput(), "synthetic")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Archive(n.ID, 1, "synthetic"); err != nil {
		t.Fatal(err)
	}
	before := healthSnapshot(t, root)
	r, err := s.Files(t.Context(), "")
	if err != nil || !r.Complete || len(r.Files) != 2 || r.RootDirectory != root || r.NotesDirectory != filepath.Join(root, "notes") {
		t.Fatal(r, err)
	}
	if r.Files[0].Path != n.ID+"/000001.md" || r.Files[1].Bytes <= 0 || r.Files[1].ModifiedAt == "" {
		t.Fatal(r)
	}
	data, _ := json.Marshal(r)
	if strings.Contains(string(data), fixtureInput().Content) || strings.Contains(string(data), fixtureInput().Title) {
		t.Fatal("inventory reads note content")
	}
	if !reflect.DeepEqual(before, healthSnapshot(t, root)) {
		t.Fatal("inventory changed disk")
	}
	// Synthetic metadata-only files suffice: inventory must not parse content.
	for i := 3; i <= 102; i++ {
		if err := os.WriteFile(filepath.Join(root, "notes", n.ID, fmt.Sprintf("%06d.md", i)), []byte("synthetic"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	r, err = s.Files(t.Context(), "")
	if err != nil || len(r.Files) != 100 || r.NextCursor != n.ID+"/000100.md" {
		t.Fatal(r, err)
	}
	r, err = s.Files(t.Context(), r.NextCursor)
	if err != nil || len(r.Files) != 2 || r.NextCursor != "" || !r.Complete || r.Files[0].Path != n.ID+"/000101.md" {
		t.Fatal(r, err)
	}
}

func TestStorageFilesRejectsUnsafePathsAndSymlinks(t *testing.T) {
	s, root := openTestStore(t)
	empty, err := s.Files(t.Context(), "")
	if err != nil || !empty.Complete || len(empty.Files) != 0 || empty.Files == nil {
		t.Fatal(empty, err)
	}
	for _, cursor := range []string{"../secret", "/etc/passwd", strings.Repeat("a", 32) + "/../000001.md", "bad/000001.md"} {
		if _, err := s.Files(t.Context(), cursor); !errors.Is(err, ErrInvalid) {
			t.Fatal(cursor, err)
		}
	}
	n, err := s.Create(fixtureInput(), "synthetic")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("/does-not-exist", filepath.Join(root, "notes", n.ID, "000002.md")); err != nil {
		t.Fatal(err)
	}
	r, err := s.Files(t.Context(), "")
	if err != nil || r.Complete || len(r.Files) != 1 || r.Issues["unsafe_revision"] != 1 {
		t.Fatal(r, err)
	}
	s.mu.Lock()
	_, err = s.Files(t.Context(), "")
	s.mu.Unlock()
	if !errors.Is(err, ErrInspectBusy) {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	r, err = s.Files(ctx, "")
	if err != nil || r.Complete || r.Issues["cancelled_or_timeout"] == 0 {
		t.Fatal(r, err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Files(t.Context(), ""); !errors.Is(err, errClosed) {
		t.Fatal(err)
	}
}
