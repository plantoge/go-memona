package memory

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"os"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

type contentSource struct{ file io.ReadSeeker }

// SaveStreamContext accepts a complete UTF-8 Markdown stream, without a content
// size quota. Spooling, hashing and validation are incremental. A failed upload
// cannot create a note/revision. Metadata is still validated by the normal store.
// id="" creates a note; otherwise expected is required. Body data never enters
// the returned Note.Content (callers return an explicit receipt, not an excerpt).
func (s *Store) SaveStreamContext(ctx context.Context, id string, expected int, in Input, reader io.Reader, author string) (Note, error) {
	if in.Content != "" || reader == nil {
		return Note{}, ErrInvalid
	}
	if in.Kind == "" {
		in.Kind = "hub"
	}
	if err := validate(in, author, false); err != nil {
		return Note{}, err
	}
	// Pin a separate directory FD so Close cannot invalidate a long upload.
	if err := s.lockRead(ctx); err != nil {
		return Note{}, err
	}
	if s.closed {
		s.mu.Unlock()
		return Note{}, errClosed
	}
	stageFD, err := openDirectory(s.stagingFD, ".", false)
	epoch := s.contentEpoch
	s.mu.Unlock()
	if err != nil {
		return Note{}, err
	}
	defer unix.Close(stageFD)
	var random [16]byte
	if _, err := rand.Read(random[:]); err != nil {
		return Note{}, errStorage
	}
	name := "upload-" + hex.EncodeToString(random[:])
	fd, err := unix.Openat(stageFD, name, unix.O_RDWR|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return Note{}, errStorage
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	// Only this owned ephemeral spool is removed; failed canonical staging
	// revisions are retained by the existing write path for diagnosis.
	defer unix.Unlinkat(stageFD, name, 0)
	h := sha256.New()
	verifier := &textVerifier{}
	writer := io.MultiWriter(f, h, verifier)
	buf := make([]byte, 32<<10)
	var size int64
	for {
		if err := ctx.Err(); err != nil {
			return Note{}, err
		}
		n, readErr := reader.Read(buf)
		if n > 0 {
			if _, err := writer.Write(buf[:n]); err != nil {
				if err == errCorrupt {
					return Note{}, ErrInvalid
				}
				return Note{}, errStorage
			}
			size += int64(n)
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			return Note{}, readErr
		}
	}
	if len(verifier.tail) != 0 {
		return Note{}, ErrInvalid
	}
	if err := ctx.Err(); err != nil {
		return Note{}, err
	}
	hash := hex.EncodeToString(h.Sum(nil))
	return s.mutationContext(ctx, func(b *readBudget) (Note, error) {
		if epoch != s.contentEpoch {
			return Note{}, ErrConflict
		}
		if id == "" {
			return s.createStreamBudget(in, author, &contentSource{f}, hash, size, b)
		}
		return s.changeLockedBudget(id, expected, author, false, nil, func(n *Note) error {
			if n.Project != in.Project || n.Kind != in.Kind {
				return ErrInvalid
			}
			if n.Kind == "skill" && n.Status == "active" {
				in.Status = "draft"
			}
			n.Title, n.Content, n.Status, n.Source = in.Title, "", in.Status, in.Source
			applyMetadata(n, in)
			if err := validate(noteInput(*n), author, false); err != nil {
				return err
			}
			n.bodySource, n.contentHash, n.contentLength = &contentSource{f}, hash, size
			return s.validateConnectionsBudget(*n, b)
		}, b)
	})
}

// ScanContext validates one current document at a time and retains only the
// caller's transformed metadata/preview. Historical bodies are never retained.
func (s *Store) ScanContext(ctx context.Context, transform func(Note) (Note, error)) ([]Note, error) {
	return s.ScanQueryContext(ctx, "", transform)
}

func (s *Store) ScanQueryContext(ctx context.Context, query string, transform func(Note) (Note, error)) ([]Note, error) {
	if len(query) > 2000 || !utf8.ValidString(query) {
		return nil, ErrInvalid
	}
	ctx, cancel := context.WithTimeout(ctx, ReadTimeout)
	defer cancel()
	if err := s.lockRead(ctx); err != nil {
		return nil, err
	}
	defer s.mu.Unlock()
	if s.closed {
		return nil, errClosed
	}
	b := &readBudget{ctx: ctx, metadataOnly: true}
	names, err := b.names(s.notesFD)
	if err != nil {
		return nil, err
	}
	out := make([]Note, 0, len(names))
	for _, id := range names {
		b.window = &contentWindow{limit: 64 << 10}
		b.matcher = newStreamMatcher(query)
		h, err := b.history(s, id, true)
		if err != nil {
			return nil, err
		}
		note := h[0]
		note.Content = validPrefix(b.window.body.String())
		if b.matcher != nil {
			note.ContentMatch = b.matcher.result()
		}
		note.contentHash, note.contentLength = "", 0
		n, err := transform(note)
		if err != nil {
			return nil, err
		}
		if int64(len(n.Content)) > ReadMaxBytes-b.bytes {
			return nil, ErrReadLimit
		}
		b.bytes += int64(len(n.Content))
		out = append(out, n)
	}
	return out, b.check()
}
