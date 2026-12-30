package memory

import (
	"context"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const StorageFilesPageSize = 100

type StorageFile struct {
	Path       string `json:"path"`
	Bytes      int64  `json:"bytes"`
	ModifiedAt string `json:"modified_at"`
}

// StorageFiles is a privileged inventory, separate from content-free health
// diagnostics. Paths are server-local, not browser-local. No file content is read.
type StorageFiles struct {
	RootDirectory  string         `json:"root_directory"`
	NotesDirectory string         `json:"notes_directory"`
	Files          []StorageFile  `json:"files"`
	NextCursor     string         `json:"next_cursor"`
	Complete       bool           `json:"complete"`
	Issues         map[string]int `json:"issues"`
}

func (s *Store) Files(ctx context.Context, cursor string) (StorageFiles, error) {
	cursorID := ""
	if cursor != "" {
		parts := strings.Split(cursor, "/")
		if len(parts) != 2 || !idPattern.MatchString(parts[0]) || !revisionPattern.MatchString(parts[1]) {
			return StorageFiles{}, ErrInvalid
		}
		cursorID = parts[0]
	}
	if !s.mu.TryLock() {
		return StorageFiles{}, ErrInspectBusy
	}
	defer s.mu.Unlock()
	if s.closed {
		return StorageFiles{}, errClosed
	}
	ctx, cancel := context.WithTimeout(ctx, InspectTimeout)
	defer cancel()
	health := StorageHealth{Integrity: IntegrityHealth{Issues: map[string]int{}}}
	v := inspector{ctx: ctx, r: &health}
	out := StorageFiles{RootDirectory: s.rootPath, NotesDirectory: filepath.Join(s.rootPath, "notes"), Files: []StorageFile{}, Issues: health.Integrity.Issues}
	for _, id := range v.names(s.notesFD) {
		if !v.allowed() {
			break
		}
		if !idPattern.MatchString(id) {
			v.issue("unexpected_note_entry")
			continue
		}
		// A cursor is a comparison key, never a filesystem path to open.
		if id < cursorID {
			continue
		}
		fd, err := openDirectory(s.notesFD, id, false)
		if err != nil {
			v.issue("note_directory_unreadable")
			continue
		}
		for _, name := range v.names(fd) {
			if !v.allowed() {
				break
			}
			if !revisionPattern.MatchString(name) {
				v.issue("revision_sequence")
				continue
			}
			path := id + "/" + name
			if path <= cursor {
				continue
			}
			var st unix.Stat_t
			if unix.Fstatat(fd, name, &st, unix.AT_SYMLINK_NOFOLLOW) != nil || !privateRegular(st) || st.Size < 0 {
				v.issue("unsafe_revision")
				continue
			}
			out.Files = append(out.Files, StorageFile{Path: path, Bytes: st.Size, ModifiedAt: time.Unix(st.Mtim.Sec, st.Mtim.Nsec).UTC().Format(time.RFC3339Nano)})
			if len(out.Files) > StorageFilesPageSize {
				break
			}
		}
		unix.Close(fd)
		if len(out.Files) > StorageFilesPageSize {
			break
		}
	}
	if len(out.Files) > StorageFilesPageSize {
		out.Files = out.Files[:StorageFilesPageSize]
		out.NextCursor = out.Files[len(out.Files)-1].Path
	}
	out.Complete = !v.stopped && len(out.Issues) == 0
	return out, nil
}
