export type MarkdownAction = 'heading' | 'bold' | 'list' | 'code';

// Offsets are textarea UTF-16 selection offsets. Never normalize existing text.
export function insertMarkdown(value: string, start: number, end: number, action: MarkdownAction) {
  const selected = value.slice(start, end);
  let text: string, selectionStart: number, selectionEnd: number;
  if (action === 'bold') {
    const label = selected || 'teks tebal';
    text = `**${label}**`; selectionStart = start + 2; selectionEnd = selectionStart + label.length;
  } else if (action === 'code') {
    const prefix = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const label = selected || 'kode';
    text = `${prefix}\`\`\`\n${label}\n\`\`\`\n`; selectionStart = start + prefix.length + 4; selectionEnd = selectionStart + label.length;
  } else {
    const lineStart = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
    const marker = action === 'heading' ? '## ' : '- ';
    const lines = value.slice(lineStart, end).split('\n');
    text = lines.map(line => marker + line).join('\n');
    selectionStart = start + marker.length;
    selectionEnd = end + marker.length * lines.length;
    return { value: value.slice(0, lineStart) + text + value.slice(end), selectionStart, selectionEnd };
  }
  return { value: value.slice(0, start) + text + value.slice(end), selectionStart, selectionEnd };
}
