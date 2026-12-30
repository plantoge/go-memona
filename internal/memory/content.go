package memory

import (
	"context"
	"io"
	"math"
	"os"
	"strings"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

const ContentPageBytes = 64 << 10

func validPrefix(s string) string {
	for !utf8.ValidString(s) {
		s = s[:len(s)-1]
	}
	return s
}

type ContentPage struct {
	Note       Note  `json:"note"`
	Offset     int64 `json:"offset"`
	NextOffset int64 `json:"next_offset"`
	TotalBytes int64 `json:"total_bytes"`
	Truncated  bool  `json:"truncated"`
}

type contentWindow struct {
	offset, limit, position int64
	body                    strings.Builder
}

func (w *contentWindow) Write(p []byte) (int, error) {
	n := len(p)
	start := max(int64(0), w.offset-w.position)
	end := min(int64(n), w.offset+w.limit-w.position)
	if end > start {
		w.body.Write(p[start:end])
	}
	w.position += int64(n)
	return n, nil
}

// ContentContext validates the complete chain but retains at most one UTF-8
// page. Revision 0 means latest; callers should pin subsequent pages to the
// returned revision so concurrent edits cannot mix two documents.
func (s *Store) ContentContext(ctx context.Context, id string, revision int, offset int64, limit int) (ContentPage, error) {
	var out ContentPage
	if offset < 0 || offset > math.MaxInt64-int64(limit) || revision < 0 || limit < 4 || limit > ContentPageBytes {
		return out, ErrInvalid
	}
	ctx, cancel := context.WithTimeout(ctx, ReadTimeout)
	defer cancel()
	if err := s.lockRead(ctx); err != nil {
		return out, err
	}
	defer s.mu.Unlock()
	if s.closed {
		return out, errClosed
	}
	b := &readBudget{ctx: ctx, metadataOnly: true}
	h, err := b.history(s, id, true)
	if err != nil {
		return out, err
	}
	if revision == 0 {
		revision = h[0].Revision
	}
	if revision > h[0].Revision {
		return out, ErrNotFound
	}
	fd, err := openDirectory(s.notesFD, id, false)
	if err != nil {
		return out, err
	}
	defer unix.Close(fd)
	w := &contentWindow{offset: offset, limit: int64(limit)}
	b.window = w
	n, err := readRevisionContent(fd, revisionName(revision), b, false)
	if err != nil {
		return out, err
	}
	if offset > n.contentLength {
		return out, ErrInvalid
	}
	body := w.body.String()
	if body != "" && !utf8.RuneStart(body[0]) {
		return out, ErrInvalid
	}
	for !utf8.ValidString(body) {
		body = body[:len(body)-1]
	}
	n.Content = body
	out = ContentPage{Note: n, Offset: offset, NextOffset: offset + int64(len(body)), TotalBytes: n.contentLength}
	out.Truncated = out.NextOffset < out.TotalBytes
	n.contentHash, n.contentLength = "", 0
	out.Note = n
	return out, nil
}

// WriteContentContext returns the exact Markdown body, not canonical metadata.
// Authentication/scope checks belong to the caller. Content is verified before
// emitting bytes; a changed external file is not a supported writer.
func (s *Store) WriteContentContext(ctx context.Context, id string, revision int, dst io.Writer) error {
	if revision < 0 {
		return ErrInvalid
	}
	if err := s.lockRead(ctx); err != nil {
		return err
	}
	locked := true
	defer func() {
		if locked {
			s.mu.Unlock()
		}
	}()
	if s.closed {
		return errClosed
	}
	b := &readBudget{ctx: ctx, metadataOnly: true}
	h, err := b.history(s, id, true)
	if err != nil {
		return err
	}
	if revision == 0 {
		revision = h[0].Revision
	}
	if revision > h[0].Revision {
		return ErrNotFound
	}
	fd, err := openDirectory(s.notesFD, id, false)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	n, err := readRevisionContent(fd, revisionName(revision), b, false)
	if err != nil {
		return err
	}
	bodyFD, err := unix.Openat(fd, revisionName(revision), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return errStorage
	}
	f := os.NewFile(uintptr(bodyFD), "download-body")
	defer f.Close()
	var stat unix.Stat_t
	if unix.Fstat(bodyFD, &stat) != nil || stat.Size < n.contentLength+1 {
		return errCorrupt
	}
	// Pin the immutable file, not the global store lock, across a slow client.
	s.mu.Unlock()
	locked = false
	source := io.NewSectionReader(f, stat.Size-n.contentLength-1, n.contentLength)
	buffer := make([]byte, 32<<10)
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		n, err := source.Read(buffer)
		if n > 0 {
			written, e := dst.Write(buffer[:n])
			if e != nil {
				return e
			}
			if written != n {
				return io.ErrShortWrite
			}
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}
