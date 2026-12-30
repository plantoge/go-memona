import test from 'node:test';
import assert from 'node:assert/strict';
import {addDeepCurrent,currentPhase,MAX_CURRENT_DRIFT,organicMotion,sampleOrganic} from '../src/lib/organic-motion.ts';

test('movement is deterministic per note ID across different sampling cadences',()=>{
  const a=organicMotion('note-123',13),b=organicMotion('note-123',13),outA=new Float32Array(6),outB=new Float32Array(6);
  for(let i=0;i<60;i++)sampleOrganic(a,i/60,outA);
  for(let i=0;i<30;i++)sampleOrganic(b,i/30,outB);
  sampleOrganic(a,1,outA);sampleOrganic(b,1,outB);
  assert.deepEqual(outA,outB);
  sampleOrganic(organicMotion('note-124',13),1,outB);
  assert.notDeepEqual(outA,outB);
});

test('drift remains local and rotations stay subtle over a long session',()=>{
  const out=new Float32Array(6),previous=new Float32Array(6);
  for(const radius of [9,13,21]){
    const motion=organicMotion(`note-${radius}`,radius);
    for(let minute=0;minute<=180;minute++){
      sampleOrganic(motion,minute*60,out);
      sampleOrganic(motion,minute*60+.01,previous);
      for(let axis=0;axis<6;axis++){
        assert.ok(Math.abs(out[axis])<=(axis<3?Math.min(13,radius*.72):.18));
        assert.ok(Math.abs(previous[axis]-out[axis])<(axis<3?.25:.01));
      }
    }
  }
});

test('nodes can move in opposite vertical directions at the same time',()=>{
  const pose=new Float32Array(6),directions=[];
  for(let i=0;i<16;i++){
    const motion=organicMotion(`note-${i}`,13);
    sampleOrganic(motion,5,pose);const y=pose[1];
    sampleOrganic(motion,5.5,pose);directions.push(pose[1]-y);
  }
  assert.ok(directions.some(v=>v>.1));
  assert.ok(directions.some(v=>v<-.1));
});

test('deep current travels across nearby notes with spatial lag and bounded displacement',()=>{
  const a=currentPhase(0,0,0), near=currentPhase(5,0,0), far=currentPhase(600,0,0);
  const base=new Float32Array(6), shifted=new Float32Array(6);
  let farDifference=0;
  for(let i=0;i<=600;i++){
    const time=i/10;
    base.fill(0);shifted.fill(0);
    addDeepCurrent(a,time,base);addDeepCurrent(near,time,shifted);
    assert.ok(Math.hypot(...base)<=MAX_CURRENT_DRIFT);
    assert.ok(Math.abs(base[0]-shifted[0])<1);
    shifted.fill(0);
    addDeepCurrent(near,time+(near[0]-a[0])/.28,shifted);
    assert.equal(base[0],shifted[0]);
    shifted.fill(0);addDeepCurrent(far,time,shifted);
    farDifference=Math.max(farDifference,Math.abs(base[0]-shifted[0]));
  }
  assert.ok(farDifference>10);
});
