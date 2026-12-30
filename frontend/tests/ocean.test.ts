import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile} from 'svelte/compiler';
import {oceanLayout,oceanDistance,oceanHeight,oceanScale,oceanSpacing,orientOcean} from '../src/lib/ocean-layout.ts';
import {pearlStyle,pearlSize,pearlLabels,pearlRadius} from '../src/lib/ocean-pearls.ts';
import {oceanField} from '../src/lib/ocean-field.ts';
import {oceanWater} from '../src/lib/ocean-water.ts';
import {ambientParticles} from '../src/lib/ocean-ambient.ts';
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

test('pearls distinguish project summaries from regular hub notes and archives',()=>{
  const node={id:'1',project:'Demo',title:'Demo',kind:'hub',archived:false,status:'verified',revision:1,updated_at:''};
  const summary={...node,is_project_summary:true};
  assert.ok(pearlStyle(summary).scale>pearlStyle(node).scale);
  assert.notEqual(pearlStyle(summary).ink,pearlStyle(node).ink);
  assert.deepEqual(pearlStyle({...summary,archived:true}),pearlStyle({...node,archived:true}));
  assert.ok(pearlSize(5,960,0,100)>pearlSize(500,960,0,100));
  assert.ok(pearlSize(120,375,1,100)>pearlSize(120,375,0,100));
});

test('labels prioritize hover, limit mobile summaries and skip overlapping or clipped labels',()=>{
  const nodes=Array.from({length:8},(_,i)=>({id:String(i),project:'Demo',title:`Demo ${i}`,kind:'hub',archived:false,status:'verified',revision:1,updated_at:'',is_project_summary:i<5}));
  const titles:string[]=[];
  const ctx={measureText:()=>({width:60}),fillText:(s:string)=>titles.push(s),beginPath(){},roundRect(){},fill(){},stroke(){}} as unknown as CanvasRenderingContext2D;
  const draw=pearlLabels(ctx,nodes);
  const points=nodes.map((_,i)=>({x:130,y:100+i*70,z:0}));
  points[0].z=2;points[1].y=points[7].y;
  draw(points,375,812,32,7,false);
  assert.deepEqual(titles,['Demo 7 · Demo · hub','Demo 2']);
  titles.length=0;
  draw(points,375,812,32,-1,true);
  assert.deepEqual(titles,['Demo 1','Demo 2','Demo 3','Demo 4','Demo 5','Demo 6']);
});

test('portrait reorientation preserves depth, fits the light canvas and reverses without drift',()=>{
  const positions=new Float32Array([-430,221,90,430,-221,13]);
  const initial=positions.slice();
  orientOcean(positions,true);
  assert.deepEqual([...positions],[-221,-430,90,221,430,13]);
  const scale=oceanScale(positions,375,812);
  assert.ok(scale>0 && scale*221<375*.44 && scale*430<812*.35);
  const short=oceanScale(positions,320,568);
  const camera=oceanDistance(positions,320/568,46,oceanHeight(320,568));
  assert.ok(284+430*short<568-120);
  assert.ok(284+430*284/((camera-90)*Math.tan(23*Math.PI/180))<568-120);
  orientOcean(positions,false);
  assert.deepEqual(positions,initial);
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
  assert.equal(ambientParticles(0).sizes.length,0);
});

test('synthetic ocean locations are stable and explicit links prioritize the inner rings',()=>{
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
  const linked={...data,edges:[{from:'0',to:'7',type:'related_to' as const}]};
  const joined=oceanLayout(linked);
  const ambient=ambientParticles(8200);
  assert.ok(ambient.sizes.length<=8200);
  assert.ok(ambient.xyz.every(Number.isFinite));
  const distance=(p:Float32Array)=>Math.hypot(p[0]-p[21],p[1]-p[22],p[2]-p[23]);
  assert.ok(distance(joined)<distance(base));
});

test('project summaries anchor two evenly spaced rings for 24 memories per project',()=>{
  const nodes=Array.from({length:120},(_,i)=>({id:String(i),project:`P${i%5}`,title:`Demo ${i}`,archived:false,revision:1,updated_at:'',kind:'hub',status:'verified',is_project_summary:i>=115}));
  const data={nodes,edges:[],truncated:false};
  const pos=oceanLayout(data);
  const captions:string[]=[];
  const ctx={measureText:()=>({width:20}),fillText:(s:string)=>captions.push(s)} as unknown as CanvasRenderingContext2D;
  const points=nodes.map((_,i)=>({x:600+pos[i*3],y:450-pos[i*3+1]}));
  pearlLabels(ctx,nodes)(points,1200,900,28,-1,false);
  assert.deepEqual(captions,['P0','P1','P2','P3','P4']);
  const reversed=oceanLayout({...data,nodes:[...nodes].reverse()});
  for(let i=0;i<nodes.length;i++)assert.deepEqual(pos.slice(3*i,3*i+3),reversed.slice(3*(119-i),3*(120-i)));
  for(let i=115;i<120;i++){
    const radii=[];
    for(let j=i-5;j>=0;j-=5)radii.push(Math.hypot(pos[3*i]-pos[3*j],pos[3*i+1]-pos[3*j+1]));
    const inner=Math.min(...radii);
    assert.equal(radii.filter(r=>Math.abs(r-inner)<.001).length,8);
    assert.equal(radii.filter(r=>Math.abs(r-2*inner)<.001).length,15);
  }
});

test('pearl cores stay separated at home zoom on desktop, portrait and landscape',()=>{
  for(const [count,groups] of [[1,1],[5,1],[120,5],[500,1],[500,12],[500,500]]){
    const nodes=Array.from({length:count},(_,i)=>({id:String(i),project:`P${i%groups}`,title:`Demo ${i}`,archived:false,revision:1,updated_at:'',kind:'hub',status:'verified',is_project_summary:i<groups}));
    for(const [w,h] of [[320,568],[375,812],[568,320],[1440,900]]){
      const pos=oceanLayout({nodes,edges:[],truncated:false});
      if(h>w*1.25)orientOcean(pos,true);
      const gap=oceanSpacing(pos);
      assert.ok(gap>0);
      const camera=oceanDistance(pos,w/h,46,oceanHeight(w,h));
      for(const gpu of [true,false]){
        const s=gpu?h/(2*camera*Math.tan(23*Math.PI/180)):oceanScale(pos,w,h);
        const size=pearlSize(count,w,0,gap*s);
        assert.ok(Number.isFinite(size)&&size>0);
        const points=nodes.map((n,i)=>{
          const depth=camera-pos[3*i+2];
          const scale=gpu?s*camera/depth:s;
          const radius=pearlRadius(size*pearlStyle(n).scale*(gpu?Math.max(.87,Math.min(1.22,900/depth)):1));
          return {x:pos[3*i]*scale,y:pos[3*i+1]*scale,radius};
        });
        for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
          const a=points[i],b=points[j];
          assert.ok((a.x-b.x)**2+(a.y-b.y)**2>(a.radius+b.radius)**2);
        }
      }
    }
  }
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
