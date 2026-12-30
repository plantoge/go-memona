import type { NoteInput } from './note-editor';
import type { Note } from './types';

export function fullContentForm(input: NoteInput, extra: Record<string,unknown> = {}): FormData {
  const { content, content_file, ...metadata } = input;
  const form = new FormData();
  form.append('metadata', JSON.stringify({...metadata,...extra,content:''}));
  form.append('content',content_file || new Blob([content],{type:'text/markdown;charset=utf-8'}),'memory.md');
  return form;
}

export async function loadFullContent(request: <T>(path:string)=>Promise<T>, path:string, note:Note):Promise<string>{
  let offset=0;
  let total:number|undefined;
  const encoder=new TextEncoder();
  const chunks:string[]=[];
  for (;;) {
    const separator=path.includes('?')?'&':'?';
    const page=await request<{note:Note;offset:number;next_offset:number;total_bytes:number;truncated:boolean}>(`${path}${separator}revision=${note.revision}&offset=${offset}`);
    if(total===undefined)total=page.total_bytes;
    if(page.note.id!==note.id || page.note.revision!==note.revision || page.offset!==offset || !Number.isSafeInteger(total) || total!<0 || page.total_bytes!==total || page.next_offset!==offset+encoder.encode(page.note.content).length || page.next_offset>total! || page.truncated!==(page.next_offset<total!) || (page.truncated && page.next_offset===offset))throw new Error('Halaman isi tidak konsisten. Buka ulang catatan.');
    chunks.push(page.note.content);
    offset=page.next_offset;
    if(!page.truncated)return chunks.join('');
  }
}
