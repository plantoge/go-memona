import test from 'node:test';
import assert from 'node:assert/strict';
import { fullContentForm, loadFullContent } from '../src/lib/full-content.ts';
import { createAPI } from '../src/lib/api.ts';

test('full content multipart preserves text/file bytes and excludes body from metadata', async () => {
  const input={project:'demo',kind:'hub',title:'Full',content:'é漢🙂\n'.repeat(20000),status:'unverified',source:''};
  const form=fullContentForm(input,{id:'fixture',expected_revision:2});
  assert.equal(JSON.parse(String(form.get('metadata'))).content,'');
  assert.equal(JSON.parse(String(form.get('metadata'))).expected_revision,2);
  assert.equal(await (form.get('content') as File).text(),input.content);
  const file=new File(['Entire file\nwithout normalization'],'original.md');
  const uploaded=fullContentForm({...input,content_file:file});
  assert.deepEqual(await (uploaded.get('content') as File).arrayBuffer(),await file.arrayBuffer());
});

test('multipart API leaves Content-Type boundary to fetch and retains CSRF',async()=>{
  const original=globalThis.fetch;let seen:RequestInit|undefined;
  globalThis.fetch=async(_url,options)=>{seen=options;return Response.json({id:'fixture'});};
  try{
    const api=createAPI(()=>{});api.setSession('synthetic');const form=new FormData();form.append('content','body');
    await api.request('/api/notes/stream','POST',form);
    assert.equal(seen?.body,form);
    assert.equal((seen?.headers as Record<string,string>)['Content-Type'],undefined);
    assert.equal((seen?.headers as Record<string,string>)['X-CSRF-Token'],'synthetic');
  }finally{globalThis.fetch=original;}
});

test('full-content editing pins immutable revision and validates UTF-8 offsets and totals',async()=>{
  const note={id:'fixture',revision:3} as any;const paths:string[]=[];
  const pages=[{note:{...note,content:'é'},offset:0,next_offset:2,total_bytes:6,truncated:true},{note:{...note,content:'🙂'},offset:2,next_offset:6,total_bytes:6,truncated:false}];
  const request=async<T>(path:string)=>{paths.push(path);return pages.shift() as T;};
  assert.equal(await loadFullContent(request,'/content-page?workspace_id=fixture',note),'é🙂');
  assert.ok(paths.every(path=>path.includes('revision=3')));assert.ok(paths[1].endsWith('offset=2'));
  for(const change of [{next_offset:1},{total_bytes:0},{truncated:false},{note:{id:'other',revision:3,content:'é'}}]){
    await assert.rejects(loadFullContent(async<T>()=>({...{note:{...note,content:'é'},offset:0,next_offset:2,total_bytes:6,truncated:true},...change} as T),'/content-page',note),/tidak konsisten/);
  }
});
