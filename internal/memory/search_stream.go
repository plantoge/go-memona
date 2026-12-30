package memory

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// Query-sized state, independent of document size. KMP substring matching and
// bounded lexical tokens cover the entire body, including beyond the preview.
type ContentMatch struct {
	Exact bool
	Terms map[string]bool
}
type streamMatcher struct {
	query    string
	prefix   []int
	matched  int
	terms    map[string]bool
	exact    bool
	tail     []byte
	token    []byte
	maxToken int
	overflow bool
}

func newStreamMatcher(query string) *streamMatcher {
	if query == "" {
		return nil
	}
	q := strings.ToLower(query)
	m := &streamMatcher{query: q, prefix: make([]int, len(q)), terms: map[string]bool{}}
	for _, term := range strings.FieldsFunc(q, func(r rune) bool { return !wordRune(r) }) {
		m.terms[term] = false
		m.maxToken = max(m.maxToken, len(term))
	}
	for i, j := 1, 0; i < len(q); i++ {
		for j > 0 && q[i] != q[j] {
			j = m.prefix[j-1]
		}
		if q[i] == q[j] {
			j++
		}
		m.prefix[i] = j
	}
	return m
}
func (m *streamMatcher) finishToken() {
	if !m.overflow {
		if _, ok := m.terms[string(m.token)]; ok {
			m.terms[string(m.token)] = true
		}
	}
	m.token = m.token[:0]
	m.overflow = false
}
func (m *streamMatcher) Write(p []byte) (int, error) {
	n := len(p)
	if len(m.tail) > 0 {
		p = append(m.tail, p...)
		m.tail = nil
	}
	for len(p) > 0 {
		if !utf8.FullRune(p) {
			m.tail = append([]byte(nil), p...)
			break
		}
		r, size := utf8.DecodeRune(p)
		p = p[size:]
		r = unicode.ToLower(r)
		text := string(r)
		for i := 0; i < len(text); i++ {
			for m.matched > 0 && text[i] != m.query[m.matched] {
				m.matched = m.prefix[m.matched-1]
			}
			if text[i] == m.query[m.matched] {
				m.matched++
			}
			if m.matched == len(m.query) {
				m.exact = true
				m.matched = m.prefix[m.matched-1]
			}
		}
		if !wordRune(r) {
			m.finishToken()
		} else if !m.overflow {
			if len(m.token)+len(text) > m.maxToken {
				m.overflow = true
				m.token = m.token[:0]
			} else {
				m.token = append(m.token, text...)
			}
		}
	}
	return n, nil
}
func wordRune(r rune) bool {
	return unicode.IsLetter(r) || unicode.IsDigit(r) || unicode.IsMark(r) || r == '_'
}
func (m *streamMatcher) result() *ContentMatch {
	m.finishToken()
	return &ContentMatch{m.exact, m.terms}
}
