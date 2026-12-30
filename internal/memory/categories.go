package memory

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// Categories are user-facing organization, independent of legacy skill semantics.
// The registry is stored beside notes; replacing it never rewrites note history.
type Category struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Project  string `json:"project,omitempty"`
	ParentID string `json:"parent_id,omitempty"`
}

type CategoryChange struct {
	Action   string `json:"action"`
	ID       string `json:"id"`
	Name     string `json:"name"`
	ParentID string `json:"parent_id"`
}

const maxCategoryRegistryBytes = 65536

func (s *Store) categoriesLocked() ([]Category, error) {
	if s.closed {
		return nil, errClosed
	}
	fd, err := unix.Openat(s.rootFD, "categories.json", unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if errors.Is(err, unix.ENOENT) {
		return []Category{{ID: "hub", Name: "hub"}}, nil
	}
	if err != nil {
		return nil, errStorage
	}
	f := os.NewFile(uintptr(fd), "categories.json")
	defer f.Close()
	var stat unix.Stat_t
	if unix.Fstat(fd, &stat) != nil || stat.Mode&unix.S_IFMT != unix.S_IFREG || stat.Nlink != 1 || stat.Size > maxCategoryRegistryBytes {
		return nil, errCorrupt
	}
	var out []Category
	decoder := json.NewDecoder(f)
	if decoder.Decode(&out) != nil || decoder.Decode(new(any)) != io.EOF {
		return nil, errCorrupt
	}
	parentsByProject := make(map[string]map[string]string)
	for _, c := range out {
		parents := parentsByProject[c.Project]
		if parents == nil {
			parents = make(map[string]string)
			parentsByProject[c.Project] = parents
		}
		_, duplicate := parents[c.ID]
		if !slugPattern.MatchString(c.ID) || !validText(c.Name, 100, true) || (c.Project != "" && !slugPattern.MatchString(c.Project)) || duplicate {
			return nil, errCorrupt
		}
		parents[c.ID] = c.ParentID
	}
	for _, c := range out {
		if !validCategoryParent(parentsByProject[c.Project], c.ID, c.ParentID) || (c.ID == "hub" && c.ParentID != "") {
			return nil, errCorrupt
		}
	}
	return out, nil
}

func validCategoryParent(parents map[string]string, id, parent string) bool {
	// The proposed chain must reach the root without crossing scopes or closing a cycle.
	for steps := 0; parent != ""; steps++ {
		if parent == id || parent == "hub" || steps >= len(parents) {
			return false
		}
		next, found := parents[parent]
		if !found {
			return false
		}
		parent = next
	}
	return true
}

func (s *Store) Categories() ([]Category, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.categoriesLocked()
}

func (s *Store) ChangeCategory(action, id, name string) ([]Category, error) {
	return s.ChangeCategoryFor("", action, id, name)
}

func (s *Store) CategoriesFor(project string) ([]Category, error) {
	all, err := s.Categories()
	if err != nil {
		return nil, err
	}
	return categoryScope(all, project), nil
}

func categoryScope(all []Category, project string) []Category {
	out := []Category{{ID: "hub", Name: "hub"}}
	for _, c := range all {
		if c.ID != "hub" && c.Project == project {
			out = append(out, c)
		}
	}
	return out
}

func (s *Store) ChangeCategoryFor(project, action, id, name string) ([]Category, error) {
	return s.ApplyCategoryChange(project, CategoryChange{Action: action, ID: id, Name: name})
}

func (s *Store) ApplyCategoryChange(project string, change CategoryChange) ([]Category, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	action, id, name, parent := change.Action, change.ID, change.Name, change.ParentID
	all, err := s.categoriesLocked()
	if err != nil {
		return nil, err
	}
	if (project != "" && !slugPattern.MatchString(project)) || id == "hub" || !slugPattern.MatchString(id) {
		return nil, ErrInvalid
	}
	if (action == "create" || action == "rename") && !validText(name, 100, true) {
		return nil, ErrInvalid
	}
	index := -1
	parents := map[string]string{}
	for i, c := range all {
		if c.Project != project {
			continue
		}
		parents[c.ID] = c.ParentID
		if c.ID == id {
			index = i
		}
	}
	if (action == "create" || action == "move") && !validCategoryParent(parents, id, parent) {
		return nil, ErrInvalid
	}
	switch action {
	case "create":
		if index >= 0 || len(categoryScope(all, project)) >= 100 {
			return nil, ErrConflict
		}
		all = append(all, Category{ID: id, Name: name, Project: project, ParentID: parent})
	case "rename":
		if index < 0 {
			return nil, ErrNotFound
		}
		all[index].Name = name
	case "move":
		if index < 0 {
			return nil, ErrNotFound
		}
		if all[index].ParentID == parent {
			return categoryScope(all, project), nil
		}
		all[index].ParentID = parent
	case "delete":
		if index < 0 {
			return nil, ErrNotFound
		}
		for _, categoryParent := range parents {
			if categoryParent == id {
				return nil, ErrConflict
			}
		}
		ids, e := directoryNames(s.notesFD)
		if e != nil {
			return nil, e
		}
		for _, noteID := range ids {
			h, e := (&readBudget{ctx: context.Background(), metadataOnly: true}).history(s, noteID, true)
			if e != nil {
				return nil, e
			}
			n := h[len(h)-1]
			if n.CategoryID() == id && ((project == "" && !strings.HasPrefix(n.Project, "ws-")) || n.Project == project) {
				return nil, ErrConflict
			}
		}
		all = append(all[:index], all[index+1:]...)
	default:
		return nil, ErrInvalid
	}
	data, err := json.Marshal(all)
	if err != nil {
		return nil, errStorage
	}
	data = append(data, '\n')
	if len(data) > maxCategoryRegistryBytes {
		return nil, ErrConflict
	}
	stage := fmt.Sprintf("categories-%d", time.Now().UnixNano())
	fd, err := unix.Openat(s.stagingFD, stage, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return nil, errStorage
	}
	f := os.NewFile(uintptr(fd), stage)
	_, err = f.Write(data)
	syncErr := f.Sync()
	closeErr := f.Close()
	if err != nil || syncErr != nil || closeErr != nil {
		return nil, errStorage
	}
	if unix.Renameat(s.stagingFD, stage, s.rootFD, "categories.json") != nil || unix.Fsync(s.rootFD) != nil || unix.Fsync(s.stagingFD) != nil {
		return nil, errStorage
	}
	return categoryScope(all, project), nil
}

func (n Note) CategoryID() string {
	if n.Category == "" {
		return "hub"
	}
	return n.Category
}

func (s *Store) MoveCategory(id string, expected int, category, author string) (Note, error) {
	return s.MoveCategoryFor("", id, expected, category, author)
}

func (s *Store) MoveCategoryFor(project, id string, expected int, category, author string) (Note, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	all, err := s.categoriesLocked()
	if err != nil {
		return Note{}, err
	}
	found := false
	for _, c := range categoryScope(all, project) {
		if c.ID == category {
			found = true
		}
	}
	if !found {
		return Note{}, ErrInvalid
	}
	h, err := (&readBudget{ctx: context.Background(), metadataOnly: true}).history(s, id, true)
	if err != nil {
		return Note{}, err
	}
	current := h[len(h)-1]
	if project != "" && current.Project != project {
		return Note{}, ErrNotFound
	}
	if project == "" && strings.HasPrefix(current.Project, "ws-") {
		return Note{}, ErrInvalid
	}
	if current.Revision != expected {
		return Note{}, ErrConflict
	}
	if current.CategoryID() == category {
		return current, nil
	}
	return s.changeLocked(id, expected, author, current.Archived, nil, func(n *Note) error { n.Category = category; return nil })
}

// ClearNotes atomically detaches all notes then permanently unlinks the tombstone.
// Startup finishes a pending purge. Accounts and registry are outside its scope.
func (s *Store) ClearNotes() (string, error) {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return "", errClosed
	}
	// Invalidate in-flight streams and key-owned upload sessions. A transfer
	// started before a deliberate clear must never repopulate the empty store.
	s.contentEpoch++
	for token, u := range s.uploads {
		u.file.Close()
		unix.Unlinkat(s.stagingFD, u.name, 0)
		delete(s.uploads, token)
	}
	if err := s.finishPurge(); err != nil {
		return "", err
	}
	backup := ".memory-purge"
	if unix.Mkdirat(s.rootFD, backup, 0700) != nil {
		return "", errStorage
	}
	newFD, err := openDirectory(s.rootFD, backup, false)
	if err != nil {
		return "", err
	}
	if unix.Fsync(newFD) != nil || unix.Fsync(s.rootFD) != nil {
		unix.Close(newFD)
		return "", errStorage
	}
	if unix.Renameat2(s.rootFD, "notes", s.rootFD, backup, unix.RENAME_EXCHANGE) != nil {
		unix.Close(newFD)
		return "", errStorage
	}
	oldFD := s.notesFD
	s.notesFD = newFD
	unix.Close(oldFD)
	s.operations = map[string]operationLocation{}
	s.operationsDirty = false
	if unix.Fsync(s.rootFD) != nil {
		return backup, errStorage
	}
	if err := s.finishPurge(); err != nil {
		return "", err
	}
	return "deleted", nil
}

// Only this fixed tombstone is deleted. dirfd traversal never follows symlinks.
// Startup resumes an interrupted purge before serving requests.
func (s *Store) finishPurge() error {
	var st unix.Stat_t
	if unix.Fstatat(s.rootFD, ".memory-purge", &st, unix.AT_SYMLINK_NOFOLLOW) == nil {
		if err := s.clearStaging(); err != nil {
			return err
		}
	}
	if err := removeTreeAt(s.rootFD, ".staging-purge"); err != nil {
		return err
	}
	return removeTreeAt(s.rootFD, ".memory-purge")
}

func (s *Store) clearStaging() error {
	if err := removeTreeAt(s.rootFD, ".staging-purge"); err != nil {
		return err
	}
	if unix.Mkdirat(s.rootFD, ".staging-purge", 0700) != nil {
		return errStorage
	}
	fd, err := openDirectory(s.rootFD, ".staging-purge", false)
	if err != nil {
		return err
	}
	if unix.Fsync(fd) != nil || unix.Fsync(s.rootFD) != nil {
		unix.Close(fd)
		return errStorage
	}
	if unix.Renameat2(s.rootFD, ".staging", s.rootFD, ".staging-purge", unix.RENAME_EXCHANGE) != nil {
		unix.Close(fd)
		return errStorage
	}
	old := s.stagingFD
	s.stagingFD = fd
	unix.Close(old)
	if unix.Fsync(s.rootFD) != nil {
		return errStorage
	}
	return removeTreeAt(s.rootFD, ".staging-purge")
}

func removeTreeAt(parent int, name string) error {
	fd, err := unix.Openat(parent, name, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if errors.Is(err, unix.ENOENT) {
		return nil
	}
	if err != nil {
		return errCorrupt
	}
	defer unix.Close(fd)
	names, err := directoryNames(fd)
	if err != nil {
		return err
	}
	for _, child := range names {
		var st unix.Stat_t
		if unix.Fstatat(fd, child, &st, unix.AT_SYMLINK_NOFOLLOW) != nil {
			return errStorage
		}
		if st.Mode&unix.S_IFMT == unix.S_IFDIR {
			if err := removeTreeAt(fd, child); err != nil {
				return err
			}
		} else if unix.Unlinkat(fd, child, 0) != nil {
			return errStorage
		}
	}
	if unix.Fsync(fd) != nil || unix.Unlinkat(parent, name, unix.AT_REMOVEDIR) != nil || unix.Fsync(parent) != nil {
		return errStorage
	}
	return nil
}
