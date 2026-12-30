import test from 'node:test';
import assert from 'node:assert/strict';
import {liquidLinks,liquidCurves,liquidDegrees,liquidRadius} from '../src/lib/living-graph.ts';
import {oceanLayout,oceanSpacing} from '../src/lib/ocean-layout.ts';

const node=(id:string,project='P')=>({id,project,title:id,kind:'hub',archived:false,status:'verified',revision:1,updated_at:''});

test('liquid links come only from explicit edges and merge reciprocal related_to',()=>{
  const nodes=['a','b','c'].map(id=>node(id));
  assert.equal(liquidLinks({nodes,edges:[],truncated:false}).links.length,0);
  const {links,hidden}=liquidLinks({nodes,truncated:false,edges:[
    {from:'a',to:'b',type:'related_to'},{from:'b',to:'a',type:'related_to'},{from:'a',to:'b',type:'related_to'},
    {from:'c',to:'a',type:'supersedes'},{from:'a',to:'c',type:'supersedes'},{from:'a',to:'zz',type:'related_to'}]});
  assert.equal(hidden,1);
  assert.equal(links.length,3);
  assert.equal(links[0].strength,1.3);
  assert.deepEqual(links.filter(l=>l.type==='supersedes').map(l=>[l.a,l.b]),[[2,0],[0,2]]);
  assert.deepEqual([...liquidDegrees(3,links)],[3,1,2]);
});

test('liquid curves start and end at node centres and are stable per note id',()=>{
  const nodes=Array.from({length:30},(_,i)=>node(String(i),`P${i%3}`));
  const edges=nodes.slice(1).map((n,i)=>({from:nodes[i].id,to:n.id,type:'related_to' as const}));
  const data={nodes,edges,truncated:false},pos=oceanLayout(data),{links}=liquidLinks(data);
  const ids=nodes.map(n=>n.id),curves=liquidCurves(pos,links,ids);
  links.forEach(({a,b},k)=>{
    assert.deepEqual([...curves.slice(k*12,k*12+3)],[...pos.slice(3*a,3*a+3)]);
    assert.deepEqual([...curves.slice(k*12+9,k*12+12)],[...pos.slice(3*b,3*b+3)]);
  });
  assert.deepEqual(liquidCurves(pos,links,ids),curves);
});

test('liquid node radius grows with degree but never overlaps neighbours',()=>{
  const nodes=Array.from({length:120},(_,i)=>node(String(i),`P${i%5}`));
  const s=oceanSpacing(oceanLayout({nodes,edges:[],truncated:false}));
  assert.ok(liquidRadius(s,8,false)>liquidRadius(s,0,false));
  assert.ok(liquidRadius(s,0,true)>liquidRadius(s,0,false));
  assert.ok(liquidRadius(s,1e6,true)<s/2);
});
