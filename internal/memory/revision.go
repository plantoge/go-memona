package memory

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

// V2 stores content only in the Markdown body. Legacy immutable revisions remain
// readable as-is. Header limits bound metadata, NOT the Markdown body.
type revisionMetadata struct {
	storedNote
	Format        int    `json:"_format"`
	ContentBytes  int64  `json:"_content_bytes"`
	ContentSHA256 string `json:"_content_sha256"`
}

func encodeRevision(w io.Writer, n Note) error {
	n.SkillMetadata = cloneSkillMetadata(n.SkillMetadata)
	body := n.Content
	n.Content = ""
	length, hash := int64(len(body)), n.contentHash
	if n.bodySource != nil {
		length, hash = n.contentLength, n.contentHash
	} else {
		h := sha256.Sum256([]byte(body))
		hash = hex.EncodeToString(h[:])
	}
	metadata, err := json.Marshal(revisionMetadata{storedNote{Note: n, Operation: n.operation}, 2, length, hash})
	if err != nil {
		return err
	}
	for _, part := range []string{"---\n", string(metadata), "\n---\n\n"} {
		if _, err := io.WriteString(w, part); err != nil {
			return err
		}
	}
	if n.bodySource != nil {
		if _, err := n.bodySource.file.Seek(0, io.SeekStart); err != nil {
			return err
		}
		written, err := io.Copy(w, n.bodySource.file)
		if err != nil {
			return err
		}
		if written != length {
			return io.ErrUnexpectedEOF
		}
	} else if _, err := io.WriteString(w, body); err != nil {
		return err
	}
	_, err = io.WriteString(w, "\n")
	return err
}

// textVerifier accepts UTF-8 split across read boundaries and rejects NUL. It
// hashes/validates a body without retaining it during metadata/history scans.
type textVerifier struct{ tail []byte }

func (v *textVerifier) Write(p []byte) (int, error) {
	n := len(p)
	if bytes.IndexByte(p, 0) >= 0 {
		return 0, errCorrupt
	}
	if len(v.tail) > 0 {
		p = append(v.tail, p...)
		v.tail = nil
	}
	for len(p) > 0 {
		if !utf8.FullRune(p) {
			v.tail = append([]byte(nil), p...)
			break
		}
		r, size := utf8.DecodeRune(p)
		if r == utf8.RuneError && size == 1 {
			return 0, errCorrupt
		}
		p = p[size:]
	}
	return n, nil
}

func readRevisionContent(dir int, name string, budget *readBudget, retain bool) (Note, error) {
	fd, err := unix.Openat(dir, name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return Note{}, errCorrupt
	}
	file := os.NewFile(uintptr(fd), name)
	defer file.Close()
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Nlink != 1 || st.Size < 0 {
		return Note{}, errCorrupt
	}
	if err := budget.check(); err != nil {
		return Note{}, err
	}
	r := bufio.NewReaderSize(file, 64<<10)
	line, err := r.ReadSlice('\n')
	if err != nil || string(line) != "---\n" {
		return Note{}, errCorrupt
	}
	var header []byte
	for {
		part, e := r.ReadSlice('\n')
		if len(header)+len(part) > 1<<20 {
			return Note{}, errCorrupt
		}
		header = append(header, part...)
		if e == nil {
			break
		}
		if e != bufio.ErrBufferFull {
			return Note{}, errCorrupt
		}
	}
	var metadata revisionMetadata
	if json.Unmarshal(header, &metadata) != nil {
		return Note{}, errCorrupt
	}
	if metadata.Format == 0 {
		if _, err := file.Seek(0, io.SeekStart); err != nil {
			return Note{}, errStorage
		}
		n, err := readLegacyRevision(file, st, budget)
		if err == nil && !retain {
			n.contentLength = int64(len(n.Content))
			sum := sha256.Sum256([]byte(n.Content))
			n.contentHash = hex.EncodeToString(sum[:])
			n.Content = ""
		}
		if err == nil && budget != nil {
			if budget.matcher != nil {
				full, e := readLegacyRevisionAt(file, st)
				if e != nil {
					return Note{}, e
				}
				_, _ = budget.matcher.Write([]byte(full.Content))
			}
			if budget.window != nil {
				full, e := readLegacyRevisionAt(file, st)
				if e != nil {
					return Note{}, e
				}
				_, _ = budget.window.Write([]byte(full.Content))
			}
			if budget.sink != nil {
				full, e := readLegacyRevisionAt(file, st)
				if e != nil {
					return Note{}, e
				}
				if _, e := io.WriteString(budget.sink, full.Content); e != nil {
					return Note{}, e
				}
			}
		}
		return n, err
	}
	metadata.SkillMetadata = cloneSkillMetadata(metadata.SkillMetadata)
	canonical, err := json.Marshal(metadata)
	if err != nil || metadata.Format != 2 || metadata.Content != "" || metadata.ContentBytes < 0 || !hashPattern.MatchString(metadata.ContentSHA256) || !bytes.Equal(bytes.TrimSuffix(header, []byte("\n")), canonical) {
		return Note{}, errCorrupt
	}
	headerBytes := int64(len(header) + 4 + 5)
	if metadata.ContentBytes != st.Size-headerBytes-1 {
		return Note{}, errCorrupt
	}
	if budget != nil {
		// Scan budget bounds retained metadata; body validation is streaming and
		// cancellable, never a per-note size quota.
		if headerBytes > ReadMaxBytes-budget.bytes {
			return Note{}, ErrReadLimit
		}
		budget.bytes += headerBytes
	}
	separator := make([]byte, 5)
	if _, err := io.ReadFull(r, separator); err != nil || string(separator) != "---\n\n" {
		return Note{}, errCorrupt
	}
	var body strings.Builder
	h := sha256.New()
	valid := &textVerifier{}
	var writer io.Writer = io.MultiWriter(h, valid)
	if retain {
		if budget != nil {
			if metadata.ContentBytes > ReadMaxBytes-budget.bytes {
				return Note{}, ErrReadLimit
			}
			budget.bytes += metadata.ContentBytes
		}
		writer = io.MultiWriter(writer, &body)
	}
	if budget != nil && budget.window != nil {
		writer = io.MultiWriter(writer, budget.window)
	}
	if budget != nil && budget.sink != nil {
		writer = io.MultiWriter(writer, budget.sink)
	}
	if budget != nil && budget.matcher != nil {
		writer = io.MultiWriter(writer, budget.matcher)
	}
	left := metadata.ContentBytes
	buf := make([]byte, 32<<10)
	for left > 0 {
		if err := budget.check(); err != nil {
			return Note{}, err
		}
		n, err := io.ReadFull(r, buf[:min(int64(len(buf)), left)])
		if err != nil {
			return Note{}, errCorrupt
		}
		if _, err := writer.Write(buf[:n]); err != nil {
			return Note{}, errCorrupt
		}
		left -= int64(n)
	}
	if len(valid.tail) != 0 || hex.EncodeToString(h.Sum(nil)) != metadata.ContentSHA256 {
		return Note{}, errCorrupt
	}
	end, err := r.ReadByte()
	if err != nil || end != '\n' {
		return Note{}, errCorrupt
	}
	if _, err := r.ReadByte(); err != io.EOF {
		return Note{}, errCorrupt
	}
	n := metadata.Note
	n.operation = metadata.Operation
	if !validOperationRecord(n.operation) || validate(noteInput(n), n.Author, true) != nil || !idPattern.MatchString(n.ID) || n.Revision < 1 || n.Revision > 999999 || !validRevisionTimes(n) {
		return Note{}, errCorrupt
	}
	n.Content = body.String()
	if !retain {
		n.contentLength = metadata.ContentBytes
		n.contentHash = metadata.ContentSHA256
	}
	return n, budget.check()
}

func readLegacyRevisionAt(f *os.File, st unix.Stat_t) (Note, error) {
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		return Note{}, errStorage
	}
	return readLegacyRevision(f, st, nil)
}

func validRevisionTimes(n Note) bool {
	created, err := time.Parse(time.RFC3339Nano, n.CreatedAt)
	if err != nil {
		return false
	}
	updated, err := time.Parse(time.RFC3339Nano, n.UpdatedAt)
	return err == nil && !updated.Before(created)
}
