import test from 'node:test';
import assert from 'node:assert/strict';
import { rootLayout } from '../src/lib/roots.js';

test('arsip tidak muncul sebagai cabang aktif meskipun kategori kurang dari empat',()=>{
  for(const count of [0,1,2,3,4]){
    const groups=Array.from({length:count+1},(_,i)=>({archive:i===count,notes:[] as object[]}));
    for(const group of groups)group.notes=Array.from({length:12},()=>({group}));
    for(const selected of groups.flatMap(g=>g.notes)){
      const layout=rootLayout(820,630,groups,selected,46);
      assert.equal(layout.branches.length,count);
      assert.ok(layout.shoots.every(p=>!p.note.group.archive));
      const points=[...layout.branches.flatMap(b=>b.leaves),...layout.roots,...layout.shoots];
      assert.equal(points.filter(p=>p.note===selected).length,1);
    }
  }
});
