import test from 'node:test';
import assert from 'node:assert/strict';
import {oceanLayout} from '../src/lib/ocean-layout.ts';
import {oceanField} from '../src/lib/ocean-field.ts';
import {oceanParticles} from '../src/lib/ocean-particles.ts';
import {pixelRatio} from '../src/lib/ocean-lite.ts';

test('light mode caps canvas allocation on phones, desktops and 4K screens',()=>{
  for(const [w,h] of [[375,812],[1920,1080],[3840,2160],[8000,360]]){
    const ratio=pixelRatio(w,h);
    assert.ok(ratio>0 && ratio<=1);
    assert.ok(Math.floor(w*ratio)*Math.floor(h*ratio)<=1400000);
    assert.ok(Math.max(w,h)*ratio<=3072);
  }
  assert.ok(oceanParticles(.1).sizes.length<5500);
});

test('synthetic ocean locations are stable and explicit links pull neighbors closer',()=>{
  const nodes=Array.from({length:1024},(_,i)=>({id:String(i),project:'Demo '+i%7,title:`Demo ${i}`,archived:false,revision:1,updated_at:'',kind:'hub',status:'verified'}));
  const data={nodes,edges:[],truncated:false};
  const base=oceanLayout(data);
  assert.deepEqual(base,oceanLayout(data));
  assert.equal(base.length,3072);
  assert.ok(base.every(Number.isFinite));
  const joined=oceanLayout({...data,edges:[{from:'0',to:'1',type:'related_to'}]});
  const distance=(p:Float32Array)=>Math.hypot(p[0]-p[3],p[1]-p[4],p[2]-p[5]);
  assert.ok(distance(joined)<distance(base));
});

test('compact ocean reduces GPU attributes and retains thousands of particles',()=>{
  const counts=[true,false].map(compact=>{
    const field=oceanField(compact);
    const {position,diameter,tint}=field.points.geometry.attributes;
    assert.equal(position.count,diameter.count);
    assert.equal(tint.count,position.count);
    field.dispose();return position.count;
  });
  assert.ok(counts[0]>3000 && counts[0]<counts[1] && counts[1]<50000);
});
