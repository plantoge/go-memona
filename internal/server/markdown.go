package server

import (
	"bytes"
	"html"
	"io"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
)

// Only presentation changes: source/downloads retain the original bytes. Raw
// HTML remains disabled in goldmark; frontmatter is escaped, never interpreted.
var noteMarkdown = goldmark.New(goldmark.WithExtensions(extension.Table, extension.Strikethrough, extension.TaskList))

func renderNoteMarkdown(content string, dst io.Writer) error {
	body := content
	first, rest, found := strings.Cut(content, "\n")
	if found && strings.TrimSuffix(first, "\r") == "---" {
		position := len(first) + 1
		for len(rest) > 0 {
			line, next, newline := strings.Cut(rest, "\n")
			marker := strings.TrimSuffix(line, "\r")
			if marker == "---" || marker == "..." {
				metadata := content[len(first)+1 : position]
				body = next
				if _, err := io.WriteString(dst, `<details class="document-frontmatter"><summary>Metadata dokumen <span>YAML</span></summary><pre><code class="language-yaml">`+html.EscapeString(metadata)+`</code></pre></details>`+"\n"); err != nil {
					return err
				}
				break
			}
			if !newline {
				break
			}
			position += len(line) + 1
			rest = next
		}
	}
	// Buffer rendering errors before writing the body to the response buffer.
	var rendered bytes.Buffer
	if err := noteMarkdown.Convert([]byte(body), &rendered); err != nil {
		return err
	}
	_, err := dst.Write(rendered.Bytes())
	return err
}
