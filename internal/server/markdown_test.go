package server

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"memona/internal/memory"
)

func TestNoteMarkdownFrontmatterTablesAndSafety(t *testing.T) {
	for _, newline := range []string{"\n", "\r\n"} {
		content := strings.ReplaceAll("---\nname: fzadp-ui\ndescription: <script>alert(1)</script>\nmetadata:\n  version: 3.8.0\n---\n\n# FZADP UI\n\n| Token | Nilai |\n| --- | --- |\n| bg | `#100D19` |\n\n```html\n<script>notExecuted()</script>\n```\n\n<script>rawHTML()</script>\n\n[bad](javascript:alert(1))\n", "\n", newline)
		var output bytes.Buffer
		if err := renderNoteMarkdown(content, &output); err != nil {
			t.Fatal(err)
		}
		html := output.String()
		for _, want := range []string{`<details class="document-frontmatter">`, "Metadata dokumen", "&lt;script&gt;alert(1)&lt;/script&gt;", "<h1>FZADP UI</h1>", "<table>", "<td><code>#100D19</code></td>", "&lt;script&gt;notExecuted()&lt;/script&gt;"} {
			if !strings.Contains(html, want) {
				t.Fatalf("missing %q: %s", want, html)
			}
		}
		if strings.Contains(html, "<script>") || strings.Contains(html, `href="javascript:`) || strings.Contains(html, "<h2>name:") {
			t.Fatal("unsafe or malformed rendering", html)
		}
	}
}

func TestNoteMarkdownPreservesOrdinaryDelimitersAndUnclosedMetadata(t *testing.T) {
	for _, content := range []string{"A paragraph\n\n---\n\nNext", "---\nname: unfinished", "# Title\n\n---\n\nbody", ""} {
		var output bytes.Buffer
		if err := renderNoteMarkdown(content, &output); err != nil {
			t.Fatal(err)
		}
		if strings.Contains(output.String(), "document-frontmatter") {
			t.Fatal("ordinary content treated as metadata", output.String())
		}
	}
}

func TestNoteMarkdownDetailDoesNotModifyStoredSource(t *testing.T) {
	f := setup(t)
	in := memory.Input{Project: "demo", Kind: "skill", Title: "Markdown fixture", Content: "---\nname: fixture\n---\n\n# Fixture\n\n| A | B |\n| --- | --- |\n| one | two |\n", Status: "draft", Source: "synthetic"}
	n, err := f.notes.Create(in, "tester")
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := login(t, f)
	for _, suffix := range []string{"", "?history=paged"} {
		w := request(f.app, "GET", "/api/notes/"+n.ID+suffix, "", cookie, "")
		var detail struct {
			Note memory.Note `json:"note"`
			HTML string      `json:"html"`
		}
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &detail) != nil {
			t.Fatal(w.Code, w.Body.String())
		}
		if detail.Note.Content != in.Content || !strings.Contains(detail.HTML, "document-frontmatter") || !strings.Contains(detail.HTML, "<table>") {
			t.Fatal("detail lost source or rendering", detail)
		}
	}
	stored, err := f.notes.Get(n.ID)
	if err != nil || stored.Content != in.Content || stored.Revision != 1 {
		t.Fatal("presentation mutated note", err)
	}
}
