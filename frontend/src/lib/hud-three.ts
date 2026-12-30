import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { knowledgeLayout } from './knowledge-graph';

export function hudThree(canvas:HTMLCanvasElement, select:(id:string)=>void, fallback:()=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.debug.onShaderError=fallback;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,1,10000);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.minDistance=60;controls.maxDistance=3800;
  controls.touches.TWO=T.TOUCH.DOLLY_PAN;controls.zoomToCursor=true;
  const graph=new T.Group(), rings=new T.Group();scene.add(graph,rings);
  const cyan=new T.Color('#8defff'),amber=new T.Color('#ffc783');
  const shape=new T.IcosahedronGeometry(1,0), wire=new T.EdgesGeometry(shape);
  const solid=new T.MeshBasicMaterial({color:'#124258',transparent:true,opacity:.77});
  const outline=new T.LineBasicMaterial({color:cyan});
  const chosen=new T.MeshBasicMaterial({color:'#765031'});
  const highlight=new T.LineBasicMaterial({color:amber});
  const edges=new T.LineBasicMaterial({color:'#519ab1',transparent:true,opacity:.52});
  const faint=new T.LineBasicMaterial({color:'#519ab1',transparent:true,opacity:.12});
  const supersedes=new T.LineBasicMaterial({color:'#cc985e',transparent:true,opacity:.65});
  const ringMaterial=new T.LineBasicMaterial({color:'#67d1e4',transparent:true,opacity:.27});
  const scanMaterial=new T.MeshBasicMaterial({color:'#85eaff',transparent:true,opacity:.15,side:T.DoubleSide,depthWrite:false});
  for(const r of [155,185,218]){
    const points=Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2;return new T.Vector3(r*Math.cos(a),r*Math.sin(a),0);});
    rings.add(new T.Line(new T.BufferGeometry().setFromPoints(points),ringMaterial));
  }
  const ticks:T.Vector3[]=[];
  for(let i=0;i<60;i++)for(const r of [224,i%5===0?237:230])ticks.push(new T.Vector3(r*Math.cos(i*Math.PI/30),r*Math.sin(i*Math.PI/30),0));
  rings.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(ticks),ringMaterial));
  const sweep=new T.Mesh(new T.RingGeometry(24,218,24,1,0,.26),scanMaterial);
  rings.add(sweep);rings.rotation.x=-.86;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ids=new Map<string,T.Mesh>(),links:{line:T.Line;from:string;to:string;type:string}[]=[];
  const home=new T.Vector3(0,45,1150), goal=new T.Vector3(),ray=new T.Raycaster(),pointer=new T.Vector2();
  let showLabels=false,suspended=false;
  const labelLayer=document.createElement('div');
  labelLayer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';
  canvas.after(labelLayer);
  const labelItems=new Map<string,HTMLSpanElement>();
  const projected=new T.Vector3();
  let focusID='',frame=0,paused=false,dirty=true,travel=false,last=0;
  function reset(){travel=false;controls.target.set(0,0,0);camera.position.copy(home);controls.update();dirty=true;}
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();home.z=Math.max(1110,1430/camera.aspect);home.z=Math.min(home.z,3650);if(!focusID)reset();dirty=true;
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();reset();
  function clear(){for(const {line} of links)line.geometry.dispose();links.length=0;graph.clear();ids.clear();labelItems.clear();labelLayer.replaceChildren();}
  function load(data:ReturnType<typeof knowledgeLayout>){
    clear();
    for(const n of data.nodes){
      const mesh=new T.Mesh(shape,solid);mesh.userData.id=n.id;mesh.position.set(n.x-600,400-n.y,n.is_project_summary?52:((n.x*17+n.y*13)%145)-72);
      const size=n.is_project_summary?21:data.nodes.length>150?9:13;mesh.scale.setScalar(size);mesh.userData.size=size;
      mesh.add(new T.LineSegments(wire,outline));graph.add(mesh);ids.set(n.id,mesh);
      if(labelItems.size<64||n.id===focusID)addLabel(n.id,n.title);
      mesh.userData.title=n.title;
    }
    for(const e of data.edges){
      const a=ids.get(e.from)!.position,b=ids.get(e.to)!.position;
      const points=e.from===e.to?new T.CubicBezierCurve3(a,a.clone().add(new T.Vector3(55,65,0)),a.clone().add(new T.Vector3(-55,65,0)),a).getPoints(16):new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(new T.Vector3(0,10,28)),b).getPoints(8);
      const line=new T.Line(new T.BufferGeometry().setFromPoints(points),edges);graph.add(line);links.push({line,...e});
    }
    dirty=true;
  }
  function addLabel(id:string,title:string){
    const el=document.createElement('span');el.hidden=true;el.textContent=title.length>38?title.slice(0,37)+'…':title;
    el.style.cssText='position:absolute;transform:translateX(-50%);white-space:nowrap;font:500 12px system-ui;color:#e7f5fa;text-shadow:0 1px 4px #070e16;background:#091923cc;padding:2px 5px;border-radius:3px';
    labelLayer.append(el);labelItems.set(id,el);
  }
  function focus(id:string){
    focusID=id;
    for(const [key,mesh] of ids){mesh.material=key===id?chosen:solid;(mesh.children[0] as T.LineSegments).material=key===id?highlight:outline;mesh.scale.setScalar(mesh.userData.size*(key===id?1.32:1));}
    for(const l of links)l.line.material=id&&l.from!==id&&l.to!==id?faint:l.type==='supersedes'?supersedes:edges;
    const mesh=ids.get(id);if(mesh&&!labelItems.has(id))addLabel(id,mesh.userData.title);rings.position.copy(mesh?.position??new T.Vector3());
    travel=!!mesh;if(mesh)goal.copy(mesh.position);dirty=true;
  }
  const events=new AbortController(),opts={signal:events.signal};
  let down:{id:number;x:number;y:number}|undefined;
  controls.addEventListener('start',()=>{travel=false;});
  canvas.addEventListener('pointerdown',e=>{down=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:undefined;},opts);
  canvas.addEventListener('pointercancel',()=>{down=undefined;},opts);
  canvas.addEventListener('pointerup',e=>{
    const start=down;down=undefined;
    if(!start||e.pointerId!==start.id||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;
    const bounds=canvas.getBoundingClientRect();pointer.set((e.clientX-bounds.left)/bounds.width*2-1,1-(e.clientY-bounds.top)/bounds.height*2);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects([...ids.values()],false)[0];if(hit)select(hit.object.userData.id);
  },opts);
  function key(e:KeyboardEvent){
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();travel=false;
    const offset=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')offset.theta+=(e.key==='ArrowLeft'?1:-1)*Math.PI/12;
    else offset.phi+=(e.key==='ArrowUp'?1:-1)*Math.PI/12;
    camera.position.setFromSpherical(offset.makeSafe()).add(controls.target);controls.update();dirty=true;
  }
  function loop(now:number){
    frame=requestAnimationFrame(loop);const dt=Math.min(50,now-(last||now));last=now;
    if(document.hidden||!canvas.clientWidth||!canvas.clientHeight)return;
    const animate=!paused&&!reduced.matches;
    if(animate)sweep.rotation.z+=dt*.00048;
    if(travel){const step=goal.clone().sub(controls.target).multiplyScalar(reduced.matches?1:1-Math.exp(-dt/105));controls.target.add(step);camera.position.add(step);if(controls.target.distanceTo(goal)<.5)travel=false;dirty=true;}
    if(controls.update()||animate||dirty){try{renderer.render(scene,camera);
      const w=canvas.clientWidth,h=canvas.clientHeight,placed:number[][]=[];
      for(const id of new Set([focusID,...labelItems.keys()])){
        const el=labelItems.get(id),mesh=ids.get(id);if(!el||!mesh)continue;
        el.hidden=true;if(id!==focusID&&!showLabels&&ids.size>10)continue;
        projected.copy(mesh.position).project(camera);const x=(projected.x+1)*w/2,y=(1-projected.y)*h/2+20;
        if(Math.abs(projected.z)>1||x<25||x>w-25||y<0||y>h-22||placed.some(([px,py])=>Math.abs(px-x)<112&&Math.abs(py-y)<24))continue;
        el.style.left=`${x}px`;el.style.top=`${y}px`;el.style.color=id===focusID?'#ffc783':'#e7f5fa';el.hidden=false;placed.push([x,y]);
      }
      dirty=false;}catch{fallback();}}
  }
  frame=requestAnimationFrame(loop);
  return {load,focus,reset,key,labels(value:boolean){showLabels=value;dirty=true;},pause(p:boolean){paused=p;dirty=true;},suspend(value:boolean){if(value===suspended)return;suspended=value;labelLayer.hidden=value;if(value){cancelAnimationFrame(frame);frame=0;}else{last=0;dirty=true;frame=requestAnimationFrame(loop);}},zoom(f:number){const offset=camera.position.clone().sub(controls.target);offset.setLength(T.MathUtils.clamp(offset.length()/f,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);dirty=true;},dispose(){cancelAnimationFrame(frame);events.abort();observer.disconnect();controls.dispose();clear();labelLayer.remove();rings.traverse(o=>{if(o instanceof T.Line||o instanceof T.Mesh)o.geometry.dispose();});shape.dispose();wire.dispose();for(const m of [solid,outline,chosen,highlight,edges,faint,supersedes,ringMaterial,scanMaterial])m.dispose();renderer.dispose();}};
}
