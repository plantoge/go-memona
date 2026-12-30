package memory

import (
	"bytes"
	"context"
	"errors"
	"golang.org/x/sys/unix"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFullContentLargeRoundtripHistoryRestart(t *testing.T) {
	s, root := openTestStore(t)
	body := strings.Repeat("# Catatan é漢🙂\n<>& \\\" utuh\n", 60000) + "akhir tanpa newline"
	in := fixtureInput()
	in.Content = body
	n, err := s.CreateContext(t.Context(), in, "tester")
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(root, "notes", n.ID, "000001.md")
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if len(data) > len(body)+8192 || !bytes.Contains(data, []byte(`"_format":2`)) {
		t.Fatal("body duplicated in metadata")
	}
	for _, read := range []func() (Note, error){func() (Note, error) { return s.GetContext(t.Context(), n.ID) }, func() (Note, error) { return s.Get(n.ID) }} {
		got, err := read()
		if err != nil || got.Content != body {
			t.Fatal("inexact large roundtrip", err)
		}
	}
	in.Content = body + "\nREVISION 2"
	n, err = s.ReviseContext(t.Context(), n.ID, 1, in, "tester")
	if err != nil {
		t.Fatal(err)
	}
	var joined strings.Builder
	var offset int64
	for {
		page, err := s.ContentContext(t.Context(), n.ID, 1, offset, 65535)
		if err != nil {
			t.Fatal(err)
		}
		joined.WriteString(page.Note.Content)
		offset = page.NextOffset
		if !page.Truncated {
			break
		}
	}
	if joined.String() != body {
		t.Fatal("paged UTF-8 content differs")
	}
	var downloaded bytes.Buffer
	if err := s.WriteContentContext(t.Context(), n.ID, 2, &downloaded); err != nil || downloaded.String() != in.Content {
		t.Fatal("download differs", err)
	}
	history, err := s.HistoryContext(t.Context(), n.ID)
	if err != nil || len(history) != 2 || history[0].Content != body || history[1].Content != in.Content {
		t.Fatal("history differs", err)
	}
	preview, err := s.HistoryPreviewContext(t.Context(), n.ID, 0, 20)
	if err != nil || len(preview.Items) != 2 || len(preview.Items[0].Content) > 16000 {
		t.Fatal("unbounded history preview", err)
	}
	if _, err = s.ArchiveContext(t.Context(), n.ID, 2, "tester"); err != nil {
		t.Fatal(err)
	}
	if _, err = s.RestoreContext(t.Context(), n.ID, 3, "tester"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ChangeCategory("create", "large", "Large fixtures"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.MoveCategory(n.ID, 4, "large", "tester"); err != nil {
		t.Fatal("large category move failed", err)
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(root)
	if err != nil {
		t.Fatal("restart failed", err)
	}
	defer s.Close()
	got, err := s.GetContext(t.Context(), n.ID)
	if err != nil || got.Content != in.Content || got.Revision != 5 || got.CategoryID() != "large" {
		t.Fatal("restart lost full content", err)
	}
	after, _ := os.ReadFile(path)
	if !bytes.Equal(data, after) {
		t.Fatal("immutable revision changed")
	}
	health, err := s.Health(t.Context())
	if err != nil || !health.Integrity.Complete || len(health.Integrity.Issues) > 0 {
		t.Fatal("large content unhealthy", health, err)
	}
}

func TestFullContentStreamAndUploadFailureAtomicity(t *testing.T) {
	s, _ := openTestStore(t)
	in := fixtureInput()
	in.Content = ""
	body := strings.Repeat("Isi lengkap é漢🙂\n", 100000)
	n, err := s.SaveStreamContext(t.Context(), "", 0, in, strings.NewReader(body), "tester")
	if err != nil {
		t.Fatal(err)
	}
	got, err := s.GetContext(t.Context(), n.ID)
	if err != nil || got.Content != body {
		t.Fatal("stream truncated", err)
	}
	for _, bad := range []string{"bad\x00body", "bad\xff", "incomplete\xe2\x82"} {
		if _, err := s.SaveStreamContext(t.Context(), "", 0, in, strings.NewReader(bad), "tester"); !errors.Is(err, ErrInvalid) {
			t.Fatal("invalid stream accepted", err)
		}
	}
	if _, err := s.SaveStreamContext(t.Context(), "", 0, in, io.MultiReader(strings.NewReader("partial"), failingContentReader{}), "tester"); err == nil {
		t.Fatal("failed read committed")
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := s.SaveStreamContext(ctx, "", 0, in, strings.NewReader(body), "tester"); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	state, err := s.BeginUploadContext(t.Context(), "owner", n.ID, 1, in)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.AppendUploadContext(t.Context(), "other", state.UploadID, 0, "wrong"); !errors.Is(err, ErrNotFound) {
		t.Fatal("cross-key upload accepted", err)
	}
	chunks := []string{strings.Repeat("a", 65536), strings.Repeat("é", 32768), "最後"}
	var offset int64
	for _, chunk := range chunks {
		out, err := s.AppendUploadContext(t.Context(), "owner", state.UploadID, offset, chunk)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := s.AppendUploadContext(t.Context(), "owner", state.UploadID, offset, chunk); err != nil {
			t.Fatal("retry rejected", err)
		}
		offset = out.NextOffset
	}
	if _, err := s.AppendUploadContext(t.Context(), "owner", state.UploadID, 0, "conflict"); !errors.Is(err, ErrConflict) {
		t.Fatal(err)
	}
	committed, err := s.CommitUploadContext(t.Context(), "owner", state.UploadID, "tester")
	if err != nil {
		t.Fatal(err)
	}
	retry, err := s.CommitUploadContext(t.Context(), "owner", state.UploadID, "tester")
	if err != nil || retry.Revision != committed.Revision {
		t.Fatal("duplicate commit", err)
	}
	got, err = s.GetContext(t.Context(), n.ID)
	if err != nil || got.Content != strings.Join(chunks, "") {
		t.Fatal("chunked content differs", err)
	}
	if err := s.CancelUploadContext(t.Context(), "owner", state.UploadID); err != nil {
		t.Fatal(err)
	}
	all, err := s.ListContext(t.Context())
	if err != nil || len(all) != 1 {
		t.Fatal("failed upload created memory", err)
	}
}

type failingContentReader struct{}

func (failingContentReader) Read([]byte) (int, error) {
	return 0, errors.New("synthetic interrupted transfer")
}

func TestFullContentBeyondJSONBudgetAndDiskFailure(t *testing.T) {
	s, root := openTestStore(t)
	in := fixtureInput()
	in.Content = ""
	body := strings.Repeat("Full UTF-8 é漢🙂\n", 1100000) // Beyond the single JSON/output budgets.
	n, err := s.SaveStreamContext(t.Context(), "", 0, in, strings.NewReader(body), "tester")
	if err != nil {
		t.Fatal(err)
	}
	var downloaded bytes.Buffer
	if err := s.WriteContentContext(t.Context(), n.ID, 1, &downloaded); err != nil || downloaded.String() != body {
		t.Fatal("large stream differs", err)
	}
	// Model a canonical write failure using only the synthetic store's FD.
	original := s.stagingFD
	bad, err := unix.Open(filepath.Join(root, "notes", n.ID, "000001.md"), unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(bad)
	_, err = s.SaveStreamContext(t.Context(), n.ID, 1, in, &beforeEOFReader{reader: strings.NewReader("replacement"), before: func() {
		s.stagingFD = bad
	}}, "tester")
	s.stagingFD = original
	if err == nil {
		t.Fatal("unwritable staging accepted")
	}
	got, err := s.ContentContext(t.Context(), n.ID, 0, 0, 65536)
	if err != nil || got.Note.Revision != 1 || got.TotalBytes != int64(len(body)) {
		t.Fatal("disk failure changed revision", err)
	}
}

type beforeEOFReader struct {
	reader io.Reader
	before func()
}

func (r *beforeEOFReader) Read(p []byte) (int, error) {
	n, err := r.reader.Read(p)
	if err == io.EOF {
		r.before()
	}
	return n, err
}

func TestFullContentLegacyRevisionNotRewritten(t *testing.T) {
	s, root := openTestStore(t)
	in := fixtureInput()
	in.Content = "legacy é漢🙂 exact\n"
	n := mustCreate(t, s, in)
	path := filepath.Join(root, "notes", n.ID, "000001.md")
	legacy := encode(n)
	if err := os.WriteFile(path, legacy, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ArchiveContext(t.Context(), n.ID, 1, "tester"); err != nil {
		t.Fatal("legacy metadata mutation failed", err)
	}
	got, err := s.GetContext(t.Context(), n.ID)
	if err != nil || got.Content != in.Content {
		t.Fatal("legacy body changed", err)
	}
	after, _ := os.ReadFile(path)
	if !bytes.Equal(after, legacy) {
		t.Fatal("legacy revision rewritten")
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	reopened, err := Open(root)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.Close()
}

func TestFullContentClearInvalidatesPendingTransfers(t *testing.T) {
	s, _ := openTestStore(t)
	in := fixtureInput()
	in.Content = ""
	upload, err := s.BeginUploadContext(t.Context(), "owner", "", 0, in)
	if err != nil {
		t.Fatal(err)
	}
	started, resume := make(chan struct{}), make(chan struct{})
	result := make(chan error, 1)
	go func() {
		_, err := s.SaveStreamContext(t.Context(), "", 0, in, &blockedFixtureReader{started: started, resume: resume}, "tester")
		result <- err
	}()
	<-started
	_, err = s.ClearNotes()
	close(resume)
	if err != nil {
		t.Fatal(err)
	}
	if err := <-result; !errors.Is(err, ErrConflict) {
		t.Fatal("stream preceding clear committed", err)
	}
	if _, err := s.CommitUploadContext(t.Context(), "owner", upload.UploadID, "tester"); !errors.Is(err, ErrNotFound) {
		t.Fatal("upload preceding clear committed", err)
	}
	all, err := s.MetadataContext(t.Context())
	if err != nil || len(all) != 0 {
		t.Fatal("clear was repopulated", err)
	}
}

type blockedFixtureReader struct {
	started, resume chan struct{}
	done            bool
}

func TestFullContentSkillStreamDraftRestoreAndBoundarySearch(t *testing.T) {
	s, _ := openTestStore(t)
	in := fixtureInput()
	in.Kind = "skill"
	in.Status = "draft"
	in.Content = ""
	body := strings.Repeat("original skill é漢🙂\n", 20000)
	n, err := s.SaveStreamContext(t.Context(), "", 0, in, strings.NewReader(body), "tester")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.PublishContext(t.Context(), n.ID, 1, "tester"); err != nil {
		t.Fatal(err)
	}
	n, err = s.SaveStreamContext(t.Context(), n.ID, 2, in, strings.NewReader("changed full procedure"), "tester")
	if err != nil || n.Status != "draft" {
		t.Fatal("active skill not drafted", err)
	}
	if _, err = s.RestoreSkillContentContext(t.Context(), n.ID, 3, 1, "tester"); err != nil {
		t.Fatal(err)
	}
	got, err := s.GetContext(t.Context(), n.ID)
	if err != nil || got.Content != body || got.Status != "draft" {
		t.Fatal("skill restore content differs", err)
	}
	for _, text := range []string{"é漢🙂 keyword", strings.Repeat("x", 65535) + " needle tail"} {
		query := "keyword"
		if strings.Contains(text, "needle") {
			query = "needle"
		}
		m := newStreamMatcher(query)
		for _, b := range []byte(text) {
			if _, err := m.Write([]byte{b}); err != nil {
				t.Fatal(err)
			}
		}
		match := m.result()
		if !match.Exact || !match.Terms[query] {
			t.Fatal("chunk boundary search failed")
		}
	}
}

func (r *blockedFixtureReader) Read(p []byte) (int, error) {
	if r.done {
		return 0, io.EOF
	}
	close(r.started)
	<-r.resume
	r.done = true
	return copy(p, "pending full body"), io.EOF
}

func TestFullContentMetadataSearchAndCorruption(t *testing.T) {
	s, root := openTestStore(t)
	in := fixtureInput()
	in.Content = strings.Repeat("x", 2<<20) + "\nUnikTail é漢 keyword\n"
	n := mustCreate(t, s, in)
	all, err := s.ScanQueryContext(t.Context(), "uniktail", func(n Note) (Note, error) { return n, nil })
	if err != nil || len(all) != 1 || len(all[0].Content) > 65536 || all[0].ContentMatch == nil || !all[0].ContentMatch.Exact || !all[0].ContentMatch.Terms["uniktail"] {
		t.Fatal("tail search missing", err)
	}
	metadata, err := s.MetadataContext(t.Context())
	if err != nil || metadata[0].Content != "" {
		t.Fatal("metadata retained content", err)
	}
	path := filepath.Join(root, "notes", n.ID, "000001.md")
	data, _ := os.ReadFile(path)
	data[len(data)-2] ^= 1
	if err := os.WriteFile(path, data, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ContentContext(t.Context(), n.ID, 0, 0, 65536); !errors.Is(err, errCorrupt) {
		t.Fatal("checksum corruption not detected", err)
	}
}
