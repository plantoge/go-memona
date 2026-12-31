import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { knowledgeLayout } from './knowledge-graph';
import {addDeepCurrent,currentPhase,MAX_CURRENT_DRIFT,organicMotion,sampleOrganic} from './organic-motion';
import {planktonMaterial} from './plankton-material';
import {oceanCurrent} from './ocean-current';
import {oceanSpecies,oceanSpeciesInfo,type OceanSpecies} from './ocean-species';
import {oceanSpeciesTexture,organismMaterial} from './ocean-species-material';

export function hudThree(canvas:HTMLCanvasElement, select:(id:string)=>void, fallback:()=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.debug.onShaderError=fallback;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,1,10000);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.minDistance=60;controls.maxDistance=3800;
  controls.touches.TWO=T.TOUCH.DOLLY_PAN;controls.zoomToCursor=true;
  const graph=new T.Group(), connections=new T.Group(), current=oceanCurrent();
  scene.add(graph,connections,current);
  const shape=new T.PlaneGeometry(3.6,3.6);
  const amber='#ffc783';
  const coral=oceanSpeciesTexture('coral'),jellyfish=oceanSpeciesTexture('jellyfish');
  const materials={
    plankton:[planktonMaterial(oceanSpeciesInfo.plankton.color),planktonMaterial(amber)],
    coral:[organismMaterial(coral,oceanSpeciesInfo.coral.color,1),organismMaterial(coral,amber,1)],
    jellyfish:[organismMaterial(jellyfish,oceanSpeciesInfo.jellyfish.color,1),organismMaterial(jellyfish,amber,1)],
  };
  const archived={
    plankton:planktonMaterial(oceanSpeciesInfo.plankton.color,.48),
    coral:organismMaterial(coral,oceanSpeciesInfo.coral.color,.48),
    jellyfish:organismMaterial(jellyfish,oceanSpeciesInfo.jellyfish.color,.48),
  };
  const euler=new T.Euler();
  const pickSphere=new T.Sphere(),hitPoint=new T.Vector3();
  const edges=new T.LineBasicMaterial({color:'#519ab1',transparent:true,opacity:.52});
  const faint=new T.LineBasicMaterial({color:'#519ab1',transparent:true,opacity:.12});
  const supersedes=new T.LineBasicMaterial({color:'#cc985e',transparent:true,opacity:.65});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ids=new Map<string,T.Mesh>();
  const swimmers:{mesh:T.Mesh;species:OceanSpecies;archived:boolean;size:number;anchor:T.Vector3;phase:number[];tilt:T.Quaternion;motion:ReturnType<typeof organicMotion>}[]=[];
  const links:{line:T.Line;from:string;to:string;type:string;rest:Float32Array;a:T.Mesh;b:T.Mesh}[]=[];
  const home=new T.Vector3(0,45,1150), goal=new T.Vector3(), cameraStep=new T.Vector3(),ray=new T.Raycaster(),pointer=new T.Vector2();
  const pose=new Float32Array(6);
  const pixelBudget=matchMedia('(pointer: coarse)').matches?650000:1450000;
  let showLabels=false,suspended=false,quality=1,slow=0,time=0;
  const labelLayer=document.createElement('div');
  labelLayer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';
  canvas.after(labelLayer);
  const labelItems=new Map<string,HTMLSpanElement>();
  const projected=new T.Vector3();
  const labelX=new Float32Array(65),labelY=new Float32Array(65);
  let focusID='',frame=0,paused=false,dirty=true,travel=false,last=0;
  function reset(){travel=false;controls.target.set(0,0,0);camera.position.copy(home);controls.update();dirty=true;}
  function resize(reframe=true){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(pixelBudget/(w*h)))*quality);renderer.setSize(w,h,false);
    current.material.uniforms.pixelRatio.value=renderer.getPixelRatio();
    current.material.uniforms.aspect.value=w/h;
    camera.aspect=w/h;camera.updateProjectionMatrix();home.z=Math.max(1110,1430/camera.aspect);home.z=Math.min(home.z,3650);if(reframe&&!focusID)reset();dirty=true;
  }
  const observer=new ResizeObserver(()=>resize());observer.observe(canvas);resize();reset();
  function clear(){for(const {line} of links)line.geometry.dispose();links.length=0;swimmers.length=0;graph.clear();connections.clear();ids.clear();labelItems.clear();labelLayer.replaceChildren();}
  function load(data:ReturnType<typeof knowledgeLayout>){
    clear();
    for(const n of data.nodes){
      const species=oceanSpecies(n);
      const mesh=new T.Mesh(shape,n.archived?archived[species]:materials[species][0]);
      mesh.userData.id=n.id;mesh.position.set(n.x-600,400-n.y,n.is_project_summary?52:((n.x*17+n.y*13)%145)-72);
      const size=species==='coral'?17:species==='jellyfish'?data.nodes.length>150?10:13:data.nodes.length>150?9:13;
      mesh.scale.setScalar(size);
      graph.add(mesh);ids.set(n.id,mesh);
      if(labelItems.size<64||n.id===focusID)addLabel(n.id,n.title);
      mesh.userData.title=n.title;
      const anchor=mesh.position.clone();
      swimmers.push({mesh,species,archived:n.archived,size,anchor,tilt:new T.Quaternion(),phase:currentPhase(anchor.x,anchor.y,anchor.z),motion:organicMotion(n.id,size)});
    }
    for(const e of data.edges){
      const from=ids.get(e.from)!,to=ids.get(e.to)!,a=from.position,b=to.position;
      const points=e.from===e.to?new T.CubicBezierCurve3(a,a.clone().add(new T.Vector3(55,65,0)),a.clone().add(new T.Vector3(-55,65,0)),a).getPoints(16):new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(new T.Vector3(0,10,28)),b).getPoints(8);
      const geometry=new T.BufferGeometry().setFromPoints(points);
      const position=geometry.getAttribute('position') as T.BufferAttribute;
      position.setUsage(T.DynamicDrawUsage);
      geometry.computeBoundingSphere();
      if(geometry.boundingSphere)geometry.boundingSphere.radius+=MAX_CURRENT_DRIFT+Math.sqrt(3)*13;
      const line=new T.Line(geometry,edges);connections.add(line);
      links.push({line,...e,rest:new Float32Array(position.array),a:from,b:to});
    }
    moveNodes(reduced.matches);dirty=true;
  }
  function addLabel(id:string,title:string){
    const el=document.createElement('span');el.hidden=true;el.textContent=title.length>38?title.slice(0,37)+'…':title;
    el.style.cssText='position:absolute;transform:translateX(-50%);white-space:nowrap;font:500 12px system-ui;color:#e7f5fa;text-shadow:0 1px 4px #070e16;background:#091923cc;padding:2px 5px;border-radius:3px';
    labelLayer.append(el);labelItems.set(id,el);
  }
  function focus(id:string){
    const prev=focusID;focusID=id;
    if(prev!==id&&labelItems.size>64){labelItems.get(prev)?.remove();labelItems.delete(prev);}
    for(const {mesh,species,archived:isArchived} of swimmers){
      mesh.material=mesh.userData.id===id?materials[species][1]:isArchived?archived[species]:materials[species][0];
    }
    scaleNodes(reduced.matches);
    for(const l of links)l.line.material=id&&l.from!==id&&l.to!==id?faint:l.type==='supersedes'?supersedes:edges;
    const mesh=ids.get(id);if(mesh&&!labelItems.has(id))addLabel(id,mesh.userData.title);
    travel=!!mesh;if(mesh)goal.copy((swimmers.find(n=>n.mesh===mesh))!.anchor);dirty=true;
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
    let hit='',nearest=Infinity;
    for(const {mesh} of swimmers){
      pickSphere.center.copy(mesh.position);
      pickSphere.radius=Math.max(mesh.scale.x,mesh.scale.y)*1.18;
      if(!ray.ray.intersectSphere(pickSphere,hitPoint))continue;
      const distance=ray.ray.origin.distanceToSquared(hitPoint);
      if(distance<nearest){nearest=distance;hit=mesh.userData.id;}
    }
    if(hit)select(hit);
  },opts);
  function key(e:KeyboardEvent){
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();travel=false;
    const offset=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')offset.theta+=(e.key==='ArrowLeft'?1:-1)*Math.PI/12;
    else offset.phi+=(e.key==='ArrowUp'?1:-1)*Math.PI/12;
    camera.position.setFromSpherical(offset.makeSafe()).add(controls.target);controls.update();dirty=true;
  }
  function scaleNodes(still:boolean){
    for(const {mesh,species,size,motion} of swimmers){
      const scale=size*(mesh.userData.id===focusID?1.32:1);
      const pulse=!still&&species==='jellyfish'?Math.sin(time*1.35+motion.phase[0])*.085:0;
      mesh.scale.set(scale*(1+pulse),scale*(1-pulse),scale);
    }
  }
  function moveNodes(still:boolean){
    scaleNodes(still);
    for(const {mesh,species,anchor,phase,tilt,motion} of swimmers){
      if(still){mesh.position.copy(anchor);tilt.identity();continue;}
      sampleOrganic(motion,time,pose);
      if(species!=='coral')addDeepCurrent(phase,time,pose);
      const drift=species==='coral'?.16:1;
      mesh.position.set(anchor.x+pose[0]*drift,anchor.y+pose[1]*drift,anchor.z+pose[2]*drift);
      tilt.setFromEuler(euler.set(pose[3]*drift,pose[4]*drift,pose[5]*drift));
    }
    if(connections.visible)updateLinks();
  }
  function updateLinks(){
    for(const {line,rest,a,b} of links){
      const position=line.geometry.getAttribute('position') as T.BufferAttribute;
      const end=rest.length-3;
      for(let i=0;i<rest.length;i+=3){
        const t=i/end,s=1-t;
        position.setXYZ(i/3,
          rest[i]+s*(a.position.x-rest[0])+t*(b.position.x-rest[end]),
          rest[i+1]+s*(a.position.y-rest[1])+t*(b.position.y-rest[end+1]),
          rest[i+2]+s*(a.position.z-rest[2])+t*(b.position.z-rest[end+2]));
      }
      position.needsUpdate=true;
    }
  }
  let currentTime=0;
  function setCurrentMode(enabled:boolean){
    current.visible=enabled;
    connections.visible=!enabled;
    if(!enabled)updateLinks();
    dirty=true;
  }
  reduced.addEventListener('change',()=>{moveNodes(reduced.matches);dirty=true;},opts);
  let drawnAt=0;
  function loop(now:number){
    frame=requestAnimationFrame(loop);
    if(document.hidden||!canvas.clientWidth||!canvas.clientHeight){last=0;return;}
    if(quality<1&&now-drawnAt<31)return;
    const elapsed=now-(last||now),dt=Math.min(50,elapsed);last=now;drawnAt=now;
    const animate=!paused&&!reduced.matches;
    if(animate){
      if(quality===1){
        slow=elapsed>26?slow+1:Math.max(0,slow-1);
        if(slow>80){quality=.72;resize(false);}
      }
      time+=dt*.001;moveNodes(false);
      if(current.visible){currentTime+=dt*.001;current.material.uniforms.seconds.value=currentTime;}
    }
    if(travel){cameraStep.copy(goal).sub(controls.target).multiplyScalar(reduced.matches?1:1-Math.exp(-dt/105));controls.target.add(cameraStep);camera.position.add(cameraStep);if(controls.target.distanceTo(goal)<.5)travel=false;dirty=true;}
    if(controls.update()||animate||dirty){try{
      for(const {mesh,tilt} of swimmers)mesh.quaternion.multiplyQuaternions(camera.quaternion,tilt);
      renderer.render(scene,camera);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      let placed=0;
      function drawLabel(id:string,el:HTMLSpanElement){
        const mesh=ids.get(id);el.hidden=true;
        if(!mesh||(id!==focusID&&!showLabels&&ids.size>10))return;
        projected.copy(mesh.position).project(camera);const x=(projected.x+1)*w/2,y=(1-projected.y)*h/2+20;
        if(Math.abs(projected.z)>1||x<25||x>w-25||y<0||y>h-22||placed===labelX.length)return;
        for(let i=0;i<placed;i++)if(Math.abs(labelX[i]-x)<112&&Math.abs(labelY[i]-y)<24)return;
        el.style.left=`${x}px`;el.style.top=`${y}px`;el.style.color=id===focusID?'#ffc783':'#e7f5fa';el.hidden=false;
        labelX[placed]=x;labelY[placed++]=y;
      }
      const focusedLabel=labelItems.get(focusID);
      if(focusedLabel)drawLabel(focusID,focusedLabel);
      for(const [id,el] of labelItems)if(id!==focusID)drawLabel(id,el);
      dirty=false;}catch{fallback();}}
  }
  frame=requestAnimationFrame(loop);
  return {load,focus,reset,key,setCurrentMode,labels(value:boolean){showLabels=value;dirty=true;},pause(p:boolean){paused=p;dirty=true;},suspend(value:boolean){if(value===suspended)return;suspended=value;labelLayer.hidden=value;if(value){cancelAnimationFrame(frame);frame=0;}else{last=0;dirty=true;frame=requestAnimationFrame(loop);}},zoom(f:number){const offset=camera.position.clone().sub(controls.target);offset.setLength(T.MathUtils.clamp(offset.length()/f,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);dirty=true;},dispose(){cancelAnimationFrame(frame);events.abort();observer.disconnect();controls.dispose();clear();labelLayer.remove();shape.dispose();current.geometry.dispose();current.material.dispose();for(const m of [...Object.values(materials).flat(),...Object.values(archived),edges,faint,supersedes])m.dispose();coral.dispose();jellyfish.dispose();renderer.dispose();}};
}
