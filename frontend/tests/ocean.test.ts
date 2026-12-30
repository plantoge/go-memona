import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile} from 'svelte/compiler';
import {oceanLayout,oceanDistance} from '../src/lib/ocean-layout.ts';
import {oceanField} from '../src/lib/ocean-field.ts';
import {oceanWater} from '../src/lib/ocean-water.ts';
import {oceanParticles} from '../src/lib/ocean-particles.ts';
import {pixelRatio} from '../src/lib/ocean-lite.ts';

test('water stays behind the graph and releases all three GPU resources',()=>{
  const water=oceanWater();
  const {geometry,material,renderOrder,frustumCulled}=water.mesh;
  assert.ok(renderOrder<0 && !frustumCulled && !material.depthWrite);
  const tile=water.uniforms.tile.value;
  assert.ok(tile.image.data.byteLength<=16384);
  const disposed=new Set();
  for(const resource of [geometry,material,tile]){
    resource.addEventListener('dispose',()=>disposed.add(resource));
  }
  water.dispose();
  assert.equal(disposed.size,3);
});

test('touch controls keep a comfortable zoom range and expose refresh',()=>{
  const ocean=readFileSync(new URL('../src/lib/ocean.ts',import.meta.url),'utf8');
  const lite=readFileSync(new URL('../src/lib/ocean-lite.ts',import.meta.url),'utf8');
  const graph=readFileSync(new URL('../src/lib/components/KnowledgeGraph.svelte',import.meta.url),'utf8');
  assert.match(ocean,/controls\.touches\.TWO=T\.TOUCH\.DOLLY_PAN/);
  assert.match(ocean,/controls\.screenSpacePanning=true/);
  assert.match(ocean,/controls\.dampingFactor=touch\?\.24/);
  assert.match(lite,/Math\.min\(10,Math\.max\(\.45/);
  assert.match(graph,/class="tool-button refresh-button"/);
  assert.match(graph,/Muat ulang data Ocean View/);
});

test('admin and workspace expose Memori only through the menu and keep Ocean mounted',()=>{
  const source=(path:string)=>readFileSync(new URL(`../src/${path}`,import.meta.url),'utf8');
  for(const app of ['App.svelte','UserApp.svelte']){
    const text=source(app);
    assert.match(text,/<OceanMenu>[\s\S]*?switchView\('notes'\)[^\n]*>Memori<\/button>/);
    assert.match(text,/covered=\{view!=='graph'\}[\s\S]*?<OceanDialog /);
  }
  assert.doesNotMatch(source('lib/components/KnowledgeGraph.svelte'),/>Memori<\/button>|onnotes/);
  assert.equal(compile(source('lib/components/OceanDialog.svelte'),{generate:'client'}).warnings.length,0);
});

test('light mode caps canvas allocation on phones, desktops and 4K screens',()=>{
  for(const [w,h] of [[375,812],[1920,1080],[3840,2160],[8000,360]]){
    const ratio=pixelRatio(w,h);
    assert.ok(ratio>0 && ratio<=1);
    assert.ok(Math.floor(w*ratio)*Math.floor(h*ratio)<=1400000);
    assert.ok(Math.max(w,h)*ratio<=3072);
  }
  const empty={nodes:[],edges:[],truncated:false};
  assert.equal(oceanParticles(empty,oceanLayout(empty),4200).sizes.length,0);
});

test('synthetic ocean locations are stable and explicit links pull neighbors closer',()=>{
  const nodes=Array.from({length:1024},(_,i)=>({id:String(i),project:'Demo '+i%7,title:`Demo ${i}`,archived:false,revision:1,updated_at:'',kind:'hub',status:'verified'}));
  const data={nodes,edges:[],truncated:false};
  const base=oceanLayout(data);
  assert.deepEqual(base,oceanLayout(data));
  assert.equal(base.length,3072);
  assert.ok(base.every(Number.isFinite));
  for(const aspect of [375/812,16/9,1]){
    const distance=oceanDistance(base,aspect,46);
    for(let i=0;i<base.length;i+=3){
      const height=(distance-base[i+2])*Math.tan(23*Math.PI/180);
      assert.ok(Math.abs(base[i])<height*aspect*.88 && Math.abs(base[i+1])<height*.72);
    }
  }
  const linked={...data,edges:[{from:'0',to:'1',type:'related_to' as const}]};
  const joined=oceanLayout(linked);
  const traces=oceanParticles(linked,joined,8200);
  assert.deepEqual(traces.xyz.slice(0,3),Array.from(joined.slice(0,3)));
  assert.ok(traces.sizes.length<=8200);
  assert.ok(traces.xyz.every(Number.isFinite));
  const distance=(p:Float32Array)=>Math.hypot(p[0]-p[3],p[1]-p[4],p[2]-p[5]);
  assert.ok(distance(joined)<distance(base));
});

test('compact ocean reduces GPU attributes and retains thousands of particles',()=>{
  const nodes=Array.from({length:500},(_,i)=>({id:String(i),project:'Demo',title:`Demo ${i}`,archived:false,revision:1,updated_at:'',kind:'hub',status:'verified'}));
  const data={nodes,edges:[],truncated:false};
  const counts=[true,false].map(compact=>{
    const field=oceanField(compact,data,oceanLayout(data));
    const {position,diameter,tint}=field.points.geometry.attributes;
    assert.equal(position.count,diameter.count);
    assert.equal(tint.count,position.count);
    field.dispose();return position.count;
  });
  assert.ok(counts[0]>3000 && counts[0]<=3600 && counts[0]<counts[1] && counts[1]<=8200);
});
