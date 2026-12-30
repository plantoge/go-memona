package memory

import (
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

func TestCategoryHierarchyPersistsWithoutRevisingNotes(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "categories.json"), []byte(`[{"id":"work","name":"Work"},{"id":"personal","name":"Personal"}]`), 0600); err != nil {
		t.Fatal(err)
	}
	s, err := Open(root)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	for _, change := range []CategoryChange{
		{Action: "create", ID: "docs", Name: "Docs", ParentID: "work"},
		{Action: "create", ID: "meetings", Name: "Meetings", ParentID: "work"},
		{Action: "create", ID: "guide", Name: "Guide", ParentID: "docs"},
	} {
		if _, err := s.ApplyCategoryChange("", change); err != nil {
			t.Fatalf("%+v: %v", change, err)
		}
	}
	n, err := s.Create(Input{Project: "demo", Title: "Guide note", Status: "unverified"}, "agent")
	if err != nil {
		t.Fatal(err)
	}
	n, err = s.MoveCategory(n.ID, n.Revision, "guide", "admin")
	if err != nil {
		t.Fatal(err)
	}
	for _, change := range []CategoryChange{
		{Action: "move", ID: "docs", ParentID: "guide"},
		{Action: "move", ID: "docs", ParentID: "docs"},
		{Action: "move", ID: "docs", ParentID: "hub"},
		{Action: "move", ID: "hub", ParentID: "work"},
		{Action: "create", ID: "outside", Name: "Outside", ParentID: "missing"},
	} {
		if _, err := s.ApplyCategoryChange("", change); err != ErrInvalid {
			t.Fatalf("%+v: want invalid, got %v", change, err)
		}
	}
	if _, err := s.ChangeCategory("delete", "docs", ""); err != ErrConflict {
		t.Fatalf("delete parent: %v", err)
	}
	move := CategoryChange{Action: "move", ID: "docs", ParentID: "personal"}
	for range 2 {
		if _, err := s.ApplyCategoryChange("", move); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(root)
	if err != nil {
		t.Fatal(err)
	}
	categories, err := s.CategoriesFor("")
	if err != nil {
		t.Fatal(err)
	}
	parents := map[string]string{}
	for _, c := range categories {
		parents[c.ID] = c.ParentID
	}
	if len(parents) != 6 || parents["docs"] != "personal" || parents["guide"] != "docs" || parents["meetings"] != "work" {
		t.Fatalf("unexpected hierarchy: %v", parents)
	}
	if current, err := s.Get(n.ID); err != nil || current.Revision != n.Revision || current.CategoryID() != "guide" {
		t.Fatalf("category or revision changed: %+v, %v", current, err)
	}
	move.ParentID = ""
	categories, err = s.ApplyCategoryChange("", move)
	if err != nil {
		t.Fatal(err)
	}
	for _, category := range categories {
		if category.ID == "docs" && category.ParentID != "" {
			t.Fatalf("not at root: %+v", category)
		}
	}
}

func TestCategoryMovePreservesContentAndHistory(t *testing.T) {
	root := t.TempDir()
	s, err := Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if _, err = s.ChangeCategory("create", "docs", "Dokumentasi"); err != nil {
		t.Fatal(err)
	}
	in := Input{Project: "demo", Kind: "knowledge", Title: "Lengkap", Content: "Detail tidak diringkas", Status: "unverified"}
	n, err := s.Create(in, "agent")
	if err != nil {
		t.Fatal(err)
	}
	if n.CategoryID() != "hub" {
		t.Fatal(n)
	}
	n, err = s.MoveCategory(n.ID, n.Revision, "docs", "admin")
	if err != nil {
		t.Fatal(err)
	}
	if n.Content != in.Content || n.CategoryID() != "docs" || n.Revision != 2 {
		t.Fatal(n)
	}
	if _, err = s.ChangeCategory("delete", "docs", ""); err != ErrConflict {
		t.Fatal(err)
	}
	in.Content = "Detail baru"
	n, err = s.Revise(n.ID, n.Revision, in, "agent")
	if err != nil {
		t.Fatal(err)
	}
	if n.CategoryID() != "docs" {
		t.Fatal("agent lost category")
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	h, err := s.History(n.ID)
	if err != nil || len(h) != 3 || h[2].CategoryID() != "docs" {
		t.Fatalf("%v %v", h, err)
	}
}

func TestClearNotesPermanentlyDeletesHistoryAndStaging(t *testing.T) {
	root := t.TempDir()
	s, err := Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if _, err = s.ChangeCategory("create", "docs", "Dokumentasi"); err != nil {
		t.Fatal(err)
	}
	n, err := s.Create(Input{Project: "demo", Kind: "fact", Title: "Before", Status: "unverified"}, "agent")
	if err != nil {
		t.Fatal(err)
	}
	backup, err := s.ClearNotes()
	if err != nil || backup == "" {
		t.Fatalf("%s %v", backup, err)
	}
	for _, name := range []string{".memory-purge", ".staging-purge"} {
		if _, err := os.Stat(filepath.Join(root, name)); !os.IsNotExist(err) {
			t.Fatalf("purge remains: %s %v", name, err)
		}
	}
	entries, err := os.ReadDir(filepath.Join(root, "notes"))
	if err != nil || len(entries) != 0 {
		t.Fatalf("history remains: %v", err)
	}
	if _, err = s.Get(n.ID); err != ErrNotFound {
		t.Fatal(err)
	}
	c, err := s.Categories()
	if err != nil || len(c) != 2 {
		t.Fatalf("%v %v", c, err)
	}
	if _, err = s.Create(Input{Project: "demo", Kind: "fact", Title: "After", Status: "unverified"}, "agent"); err != nil {
		t.Fatal(err)
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if _, err = s.Get(n.ID); err != ErrNotFound {
		t.Fatal(err)
	}
}

func TestCategoryWorkspaceIsolationAndArchivedMove(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if _, err := s.ChangeCategoryFor("ws-a", "create", "docs", "A private label"); err != nil {
		t.Fatal(err)
	}
	cs, err := s.CategoriesFor("ws-b")
	if err != nil || len(cs) != 1 {
		t.Fatalf("leaked: %v %v", cs, err)
	}
	n, err := s.Create(Input{Project: "ws-a", Title: "Note", Status: "unverified"}, "agent")
	if err != nil {
		t.Fatal(err)
	}
	if n.Kind != "hub" {
		t.Fatal(n.Kind)
	}
	if _, err := s.MoveCategoryFor("ws-b", n.ID, n.Revision, "hub", "user:b"); err != ErrNotFound {
		t.Fatal(err)
	}
	n, err = s.Archive(n.ID, n.Revision, "admin")
	if err != nil {
		t.Fatal(err)
	}
	n, err = s.MoveCategoryFor("ws-a", n.ID, n.Revision, "docs", "user:a")
	if err != nil {
		t.Fatal(err)
	}
	if !n.Archived || n.CategoryID() != "docs" {
		t.Fatal(n)
	}
	if _, err := s.History(n.ID); err != nil {
		t.Fatal(err)
	}
}

func TestInterruptedPurgeResumesWithoutFollowingSymlinks(t *testing.T) {
	root := t.TempDir()
	s, err := Open(root)
	if err != nil {
		t.Fatal(err)
	}
	n, err := s.Create(Input{Project: "demo", Title: "Old", Status: "unverified"}, "agent")
	if err != nil {
		t.Fatal(err)
	}
	outside := filepath.Join(t.TempDir(), "keep.txt")
	if err := os.WriteFile(outside, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, ".staging", "link")); err != nil {
		t.Fatal(err)
	}
	if err := unix.Mkdirat(s.rootFD, ".memory-purge", 0700); err != nil {
		t.Fatal(err)
	}
	if err := unix.Renameat2(s.rootFD, "notes", s.rootFD, ".memory-purge", unix.RENAME_EXCHANGE); err != nil {
		t.Fatal(err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if _, err := s.Get(n.ID); err != ErrNotFound {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, ".memory-purge")); !os.IsNotExist(err) {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(outside); err != nil || string(data) != "keep" {
		t.Fatalf("external target affected: %v", err)
	}
	if entries, err := os.ReadDir(filepath.Join(root, ".staging")); err != nil || len(entries) != 0 {
		t.Fatalf("staging remains %v", err)
	}
}
