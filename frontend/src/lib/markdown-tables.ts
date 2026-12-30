// Source offsets are UTF-16 (like textarea selections). Unedited Markdown is
// never reserialized: changing one cell replaces only its original text span.
export interface TableCell { start: number; end: number; text: string }
export interface TableRow { start: number; end: number; cells: TableCell[] }
export interface MarkdownTable {
  start: number; end: number; header: TableRow; separator: TableRow;
  rows: TableRow[]; align: ('left' | 'center' | 'right')[]; newline: string;
}
export type DocumentBlock = { type: 'text'; start: number; end: number } | { type: 'table'; start: number; end: number; table: MarkdownTable };
interface Line { start: number; end: number; text: string }

function row(line: Line): TableRow | null {
  if (/^(?: {4}|\t)/.test(line.text)) return null;
  const pipes: number[] = [];
  let slashes = 0;
  for (let i = 0; i < line.text.length; i++) {
    const char = line.text[i];
    if (char === '|' && slashes % 2 === 0) pipes.push(i);
    slashes = char === '\\' ? slashes + 1 : 0;
  }
  if (!pipes.length) return null;
  const first = pipes[0], last = pipes.at(-1)!;
  const leading = line.text.slice(0, first).trim() === '';
  const trailing = line.text.slice(last + 1).trim() === '';
  const boundaries = [leading ? first : -1, ...pipes.filter(p => (!leading || p !== first) && (!trailing || p !== last)), trailing ? last : line.text.length];
  const cells: TableCell[] = [];
  for (let i = 1; i < boundaries.length; i++) {
    const a = boundaries[i - 1] + 1, b = boundaries[i];
    const raw = line.text.slice(a, b), space = raw.match(/^\s*/)?.[0].length || 0;
    const text = raw.trim();
    const start = line.start + a + space;
    cells.push({ start, end: start + text.length, text: text.replace(/(\\+)\|/g, (_, slashes: string) => '\\'.repeat(Math.floor(slashes.length / 2)) + '|') });
  }
  return { start: line.start, end: line.end, cells };
}

export function documentBlocks(source: string): DocumentBlock[] {
  const lines: Line[] = [];
  const pattern = /[^\r\n]*(?:\r\n|\n|\r|$)/g;
  for (const match of source.matchAll(pattern)) {
    if (!match[0]) continue;
    lines.push({ start: match.index!, end: match.index! + match[0].length, text: match[0].replace(/[\r\n]+$/, '') });
  }
  const blocks: DocumentBlock[] = [];
  let textStart = 0, fence = '', fenceLength = 0, frontmatter = lines[0]?.text === '---', totalCells = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (frontmatter) { if (i > 0 && /^(---|\.\.\.)\s*$/.test(line.text)) frontmatter = false; continue; }
    const marker = line.text.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence && marker[1].length >= fenceLength && !marker[2].trim()) fence = '';
      continue;
    }
    if (marker) { fence = marker[1][0]; fenceLength = marker[1].length; continue; }
    if (!lines[i + 1]) continue;
    const header = row(line), separator = row(lines[i + 1]);
    if (!header || !separator || !header.cells.length || header.cells.length !== separator.cells.length || !separator.cells.every(c => /^:?-+:?$/.test(c.text))) continue;
    // A pipe table in a list/blockquote/HTML block needs a full Markdown AST.
    // Leave such constructs in source instead of guessing and rewriting them.
    if (/^ {0,3}(?:>|[-+*]\s|\d+[.)]\s|<)/.test(line.text)) continue;
    const rows: TableRow[] = [];
    let j = i + 2, rectangular = true;
    for (; j < lines.length; j++) {
      const next = row(lines[j]);
      if (!next || !lines[j].text.trim()) break;
      if (next.cells.length !== header.cells.length) rectangular = false;
      rows.push(next);
    }
    const count = header.cells.length * (rows.length + 1);
    // Bound DOM size without truncating stored content. Source mode is complete.
    if (!rectangular || count > 2000 || totalCells + count > 4000) { i = j - 1; continue; }
    totalCells += count;
    const end = lines[j - 1].end;
    const table: MarkdownTable = { start: line.start, end, header, separator, rows, align: separator.cells.map(c => c.text.endsWith(':') ? c.text.startsWith(':') ? 'center' : 'right' : 'left'), newline: source.slice(line.start, line.end).endsWith('\r\n') ? '\r\n' : '\n' };
    if (line.start > textStart) blocks.push({ type: 'text', start: textStart, end: line.start });
    blocks.push({ type: 'table', start: line.start, end, table });
    textStart = end; i = j - 1;
  }
  if (textStart < source.length || !blocks.length) blocks.push({ type: 'text', start: textStart, end: source.length });
  return blocks;
}

export function replaceTableCell(source: string, table: MarkdownTable, rowIndex: number, column: number, value: string): string {
  const cell = (rowIndex === 0 ? table.header : table.rows[rowIndex - 1])?.cells[column];
  if (!cell) return source;
  // Literal pipes must be escaped for GFM, including inside inline code spans.
  const text = value.replace(/[\r\n]/g, ' ').trim().replace(/(\\*)\|/g, (_, slashes: string) => '\\'.repeat(slashes.length * 2 + 1) + '|');
  const padding = text.endsWith('\\') && source[cell.end] === '|' ? ' ' : '';
  return source.slice(0, cell.start) + text + padding + source.slice(cell.end);
}

export function appendTableRow(source: string, table: MarkdownTable): string {
  const prefix = table.end > 0 && !/[\r\n]/.test(source[table.end - 1]) ? table.newline : '';
  const text = prefix + '| ' + table.header.cells.map(() => ' ').join(' | ') + ' |' + table.newline;
  return source.slice(0, table.end) + text + source.slice(table.end);
}

export function appendTableColumn(source: string, table: MarkdownTable): string {
  let result = source;
  // Work backwards to retain all the original cell offsets and alignment marks.
  for (const item of [...[table.header, table.separator], ...table.rows].reverse()) {
    const line = source.slice(item.start, item.end), body = line.replace(/[\r\n]+$/, '');
    const at = item.start + body.trimEnd().length;
    const suffix = body.trimEnd().endsWith('|') ? (item === table.separator ? ' --- |' : '   |') : (item === table.separator ? ' | ---' : ' |   |');
    result = result.slice(0, at) + suffix + result.slice(at);
  }
  return result;
}
