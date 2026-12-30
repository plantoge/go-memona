package memory

import (
	"context"
	"golang.org/x/sys/unix"
	"io"
	"os"
)

// RestoreSkillContentContext copies historical title/body/source into a new
// draft without retaining the body, preserving current relationships/metadata.
func (s *Store) RestoreSkillContentContext(ctx context.Context, id string, expected, source int, author string) (Note, error) {
	if source < 1 || source > expected {
		return Note{}, ErrInvalid
	}
	return s.mutationContext(ctx, func(b *readBudget) (Note, error) {
		read := *b
		read.metadataOnly = true
		history, err := read.history(s, id, false)
		b.bytes, b.entries = read.bytes, read.entries
		if err != nil {
			return Note{}, err
		}
		if source > len(history) {
			return Note{}, ErrNotFound
		}
		previous := history[source-1]
		dir, err := openDirectory(s.notesFD, id, false)
		if err != nil {
			return Note{}, err
		}
		defer unix.Close(dir)
		fd, err := unix.Openat(dir, revisionName(source), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		if err != nil {
			return Note{}, errStorage
		}
		f := os.NewFile(uintptr(fd), "skill-source")
		defer f.Close()
		stat, err := f.Stat()
		if err != nil {
			return Note{}, errStorage
		}
		return s.changeLockedBudget(id, expected, author, false, nil, func(n *Note) error {
			if n.Kind != "skill" {
				return ErrConflict
			}
			n.Title, n.Source, n.Status, n.Content = previous.Title, previous.Source, "draft", ""
			n.contentHash, n.contentLength = previous.contentHash, previous.contentLength
			n.bodySource = &contentSource{io.NewSectionReader(f, stat.Size()-previous.contentLength-1, previous.contentLength)}
			if previous.contentLength <= ContentPageBytes {
				data, err := io.ReadAll(n.bodySource.file)
				if err != nil {
					return errStorage
				}
				n.Content = string(data)
			}
			return validate(noteInput(*n), author, false)
		}, b)
	})
}
