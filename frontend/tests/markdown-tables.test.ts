import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
import { documentBlocks, replaceTableCell, appendTableRow, appendTableColumn, type MarkdownTable } from '../src/lib/markdown-tables.ts';

function table(source: string): MarkdownTable {
  const block = documentBlocks(source).find(b => b.type === 'table');
  assert.ok(block?.type === 'table');
  return block.table;
}
test('tables become editable rows and columns without modifying surrounding Markdown', () => {
  const source = '---\nname: fixture\n---\n\n# Judul\n\n| Nama | Nilai |\n| :--- | ---: |\n| é漢🙂 | 10 |\n\nPenutup\n';
  const blocks = documentBlocks(source), t = table(source);
  assert.equal(blocks.map(b => source.slice(b.start, b.end)).join(''), source);
  assert.deepEqual(t.align, ['left', 'right']);
  assert.equal(t.rows[0].cells[0].text, 'é漢🙂');
  assert.equal(replaceTableCell(source, t, 1, 1, '20'), source.replace('| 10 |', '| 20 |'));
  assert.equal(replaceTableCell(source, t, 0, 0, 'Label'), source.replace('| Nama |', '| Label |'));
});
test('cell pipes, inline code, HTML and CRLF remain text and round-trip safely', () => {
  const source = 'Intro\r\n\r\n| A | B |\r\n| --- | :---: |\r\n| a\\|b | `x\\|y` |\r\nAkhir';
  const t = table(source);
  assert.equal(t.rows[0].cells[0].text, 'a|b');
  assert.equal(t.rows[0].cells[1].text, '`x|y`');
  const changed = replaceTableCell(source, t, 1, 0, '<img onerror=alert(1)> | é🙂');
  assert.ok(changed.includes('<img onerror=alert(1)> \\| é🙂'));
  assert.equal(table(changed).rows[0].cells[0].text, '<img onerror=alert(1)> | é🙂');
  assert.equal(changed.replace('<img onerror=alert(1)> \\| é🙂', 'a\\|b'), source);
  for (const value of ['slash \\| pipe', 'é漢🙂', 'a|b|c', '`code|value`']) {
    assert.equal(table(replaceTableCell(source, t, 1, 0, value)).rows[0].cells[0].text, value);
  }
  const compact = '|A|B|\n|-|-|\n|x|y|';
  assert.equal(table(replaceTableCell(compact, table(compact), 1, 0, 'path\\')).rows[0].cells[0].text, 'path\\');
});
test('fences, indented code, YAML and irregular tables are not rewritten as tables', () => {
  for (const source of ['```md\n| A | B |\n| --- | --- |\n```', '~~~\n| A | B |\n| --- | --- |\n~~~', '---\nx: |\n  | A | B |\n  | --- | --- |\n---', '    | A | B |\n    | --- | --- |', '| A | B |\n| --- | --- |\n| extra | cell | value |']) {
    assert.ok(documentBlocks(source).every(b => b.type === 'text'), source);
  }
});
test('adding rows and columns retains delimiters, alignment, newline and adjacent content', () => {
  for (const newline of ['\n', '\r\n']) {
    for (const outer of [true, false]) {
      const source = (outer ? '| A | B |\n| :--- | ---: |\n| 1 | 2 |\n' : 'A | B\n:--- | ---:\n1 | 2\n').replaceAll('\n', newline) + newline + 'AFTER';
      const added = appendTableRow(source, table(source));
      assert.equal(table(added).rows.length, 2);
      assert.ok(added.endsWith(newline + 'AFTER'));
      const column = appendTableColumn(source, table(source));
      assert.equal(table(column).header.cells.length, 3);
      assert.deepEqual(table(column).align.slice(0, 2), ['left', 'right']);
      assert.equal(table(column).rows[0].cells[1].text, '2');
      assert.ok(column.endsWith(newline + 'AFTER'));
    }
  }
  const source = '| A |\n| --- |\n| last |';
  assert.equal(table(appendTableRow(source, table(source))).rows.length, 2);
});
test('multiple tables and empty cells stay editable; oversized tables stay complete in source', () => {
  const source = '| A | B |\n| --- | --- |\n|   |   |\n\nText\n\n| C |\n| --- |\n| D |\n';
  assert.equal(documentBlocks(source).filter(b => b.type === 'table').length, 2);
  assert.equal(table(replaceTableCell(source, table(source), 1, 0, 'filled')).rows[0].cells[0].text, 'filled');
  const huge = '| A | B |\n| --- | --- |\n' + '| one | two |\n'.repeat(2000);
  assert.ok(documentBlocks(huge).every(b => b.type === 'text'));
  assert.equal(documentBlocks(huge).map(b => huge.slice(b.start, b.end)).join(''), huge);
});
test('table document is safe native form controls, not editable HTML, and compiles accessibly', () => {
  for (const name of ['TableCellEditor', 'TableDocumentEditor', 'MarkdownEditor', 'DocumentEditor']) {
    const source = readFileSync(new URL(`../src/lib/components/${name}.svelte`, import.meta.url), 'utf8');
    assert.deepEqual(compile(source, { filename: `${name}.svelte`, generate: 'client' }).warnings, []);
    assert.doesNotMatch(source, /\{@html|contenteditable/);
  }
});
