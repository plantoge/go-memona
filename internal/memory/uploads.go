package memory

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"io"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

const UploadChunkBytes = 64 << 10
const UploadTTL = 30 * time.Minute

type pendingUpload struct {
	owner, name, id string
	expected        int
	input           Input
	file            *os.File
	offset          int64
	expires         time.Time
	receipt         *Note
}
type UploadState struct {
	UploadID   string `json:"upload_id"`
	NextOffset int64  `json:"next_offset"`
	ChunkBytes int    `json:"chunk_bytes"`
	ExpiresAt  string `json:"expires_at"`
}

func (s *Store) expireUploads() {
	for id, u := range s.uploads {
		if time.Now().After(u.expires) {
			u.file.Close()
			unix.Unlinkat(s.stagingFD, u.name, 0)
			delete(s.uploads, id)
		}
	}
}
func uploadState(id string, u *pendingUpload) UploadState {
	return UploadState{id, u.offset, UploadChunkBytes, u.expires.UTC().Format(time.RFC3339)}
}

// Uploads are process-local, key-owned and expire. Each chunk is bounded, not
// the total document. Nothing is visible in notes until atomic commit succeeds.
func (s *Store) BeginUploadContext(ctx context.Context, owner, id string, expected int, in Input) (UploadState, error) {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	if err := ctx.Err(); err != nil {
		return UploadState{}, err
	}
	s.expireUploads()
	if len(s.uploads) >= 8 {
		return UploadState{}, ErrReadLimit
	}
	if in.Kind == "" {
		in.Kind = "hub"
	}
	if in.Content != "" || owner == "" || (id != "" && (!idPattern.MatchString(id) || expected < 1)) {
		return UploadState{}, ErrInvalid
	}
	if err := validate(in, owner, false); err != nil {
		return UploadState{}, err
	}
	if err := s.lockRead(ctx); err != nil {
		return UploadState{}, err
	}
	defer s.mu.Unlock()
	if s.closed {
		return UploadState{}, errClosed
	}
	var random [16]byte
	if _, err := rand.Read(random[:]); err != nil {
		return UploadState{}, errStorage
	}
	token := hex.EncodeToString(random[:])
	name := "upload-" + token
	fd, err := unix.Openat(s.stagingFD, name, unix.O_RDWR|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return UploadState{}, errStorage
	}
	u := &pendingUpload{owner: owner, name: name, id: id, expected: expected, input: in, file: os.NewFile(uintptr(fd), name), expires: time.Now().Add(UploadTTL)}
	if s.uploads == nil {
		s.uploads = map[string]*pendingUpload{}
	}
	s.uploads[token] = u
	return uploadState(token, u), nil
}

func (s *Store) AppendUploadContext(ctx context.Context, owner, token string, offset int64, content string) (UploadState, error) {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	s.expireUploads()
	u := s.uploads[token]
	if u == nil || u.owner != owner {
		return UploadState{}, ErrNotFound
	}
	if err := ctx.Err(); err != nil {
		return UploadState{}, err
	}
	if len(content) > UploadChunkBytes || len(content) == 0 || offset < 0 || u.receipt != nil {
		return UploadState{}, ErrInvalid
	}
	if offset < u.offset {
		if int64(len(content)) > u.offset-offset {
			return UploadState{}, ErrConflict
		}
		old := make([]byte, len(content))
		if _, err := u.file.ReadAt(old, offset); err != nil || string(old) != content {
			return UploadState{}, ErrConflict
		}
		return uploadState(token, u), nil
	}
	if offset != u.offset {
		return UploadState{}, ErrConflict
	}
	// JSON chunks must each contain complete valid UTF-8. Full stream is also
	// checked at commit, including NUL, before any canonical write is possible.
	if !utf8.ValidString(content) || strings.ContainsRune(content, 0) {
		return UploadState{}, ErrInvalid
	}
	written, err := u.file.WriteAt([]byte(content), offset)
	if err != nil || written != len(content) {
		return UploadState{}, errStorage
	}
	u.offset += int64(written)
	u.expires = time.Now().Add(UploadTTL)
	return uploadState(token, u), nil
}

func (s *Store) UploadInputContext(ctx context.Context, owner, token string) (Input, string, int, error) {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	s.expireUploads()
	if err := ctx.Err(); err != nil {
		return Input{}, "", 0, err
	}
	u := s.uploads[token]
	if u == nil || u.owner != owner {
		return Input{}, "", 0, ErrNotFound
	}
	return u.input, u.id, u.expected, nil
}

func (s *Store) CommitUploadContext(ctx context.Context, owner, token, author string) (Note, error) {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	s.expireUploads()
	u := s.uploads[token]
	if u == nil || u.owner != owner {
		return Note{}, ErrNotFound
	}
	if u.receipt != nil {
		return *u.receipt, nil
	}
	if _, err := u.file.Seek(0, io.SeekStart); err != nil {
		return Note{}, errStorage
	}
	n, err := s.SaveStreamContext(ctx, u.id, u.expected, u.input, u.file, author)
	if err != nil {
		return Note{}, err
	}
	u.receipt = &n
	return n, nil
}

func (s *Store) CancelUploadContext(ctx context.Context, owner, token string) error {
	s.uploadMu.Lock()
	defer s.uploadMu.Unlock()
	s.expireUploads()
	if err := ctx.Err(); err != nil {
		return err
	}
	u := s.uploads[token]
	if u == nil || u.owner != owner {
		return ErrNotFound
	}
	u.file.Close()
	unix.Unlinkat(s.stagingFD, u.name, 0)
	delete(s.uploads, token)
	return nil
}
