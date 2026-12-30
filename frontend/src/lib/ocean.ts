import {pixelRatio} from './ocean-lite';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {GraphData} from './types';
import {oceanField} from './ocean-field';
import {oceanLayout,oceanDistance} from './ocean-layout';
import {oceanWater} from './ocean-water';

export function ocean(canvas:HTMLCanvasElement,overlay:HTMLCanvasElement,data:GraphData,open:(id:string)=>void,fallback:()=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,depth:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
  renderer.setClearColor(0x000000,0);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(46,1,1,6000);
  const water=oceanWater();scene.add(water.mesh);
  renderer.debug.onShaderError=fallback;
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true; controls.dampingFactor=.105; controls.minDistance=65; controls.maxDistance=2300;
  controls.touches.ONE=T.TOUCH.ROTATE; controls.touches.TWO=T.TOUCH.DOLLY_PAN;
  controls.screenSpacePanning=true;
  controls.enableZoom=true; controls.zoomToCursor=true;
  const ctx=overlay.getContext('2d')!;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {nodes,edges}=data, base=oceanLayout(data), coords=base.slice();
  const compact=innerWidth<700 || navigator.hardwareConcurrency<=4;
  const field=oceanField(compact,data,base);scene.add(field.points);
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const links=edges.map(e=>({a:ids.get(e.from)!,b:ids.get(e.to)!,gold:e.type==='supersedes'}));
  const colors=nodes.map(n=>n.archived?'#6590ac':n.is_project_summary?'#ffda86':n.status==='active'?'#71ffb6':n.kind==='skill'?'#91e1ff':n.kind==='decision'?'#80baff':'#64faff');
  const geo=new T.BufferGeometry(), pos=new T.BufferAttribute(coords,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('tint',new T.Float32BufferAttribute(colors.flatMap(c=>new T.Color(c).toArray()),3));
  const weight=new T.Float32BufferAttribute(nodes.map(()=>1),1); geo.setAttribute('weight',weight);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{size:{value:1}},
    vertexShader:`attribute vec3 tint; attribute float weight; uniform float size; varying vec3 light;
    void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
    gl_PointSize=size*clamp(900./max(1.,-v.z),.8,1.6)*sqrt(weight);light=tint*weight;}`,
    fragmentShader:`varying vec3 light;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>=1.) discard;
    float core=1.-smoothstep(.06,.19,r);
    float halo=exp(-5.8*r)*(1.-smoothstep(.65,1.,r));
    gl_FragColor=vec4(light*(.85*core+.86*halo)+vec3(.7*core),1.);}`});
  scene.add(new T.Points(geo,mat));
  const screen=nodes.map(()=>new T.Vector3()), cells=new Map<number,number>();
  const nextInCell=new Int32Array(nodes.length);
  const names=nodes.map(n=>n.title.slice(0,42)),widths=new Float32Array(nodes.length);
  let deadline=0;
  let w=0,h=0,home=1000,ratio=1,quality=1,time=0,last=0,frame=0,slow=0;
  let graph=false,paused=false,labels=false,dirty=true,hover=-1,selected=-1,near=new Set<number>();
  let target:T.Vector3|null=null,distance=0,scroll=0,down:PointerEvent|null=null,timer=0;
  const pointer=new T.Vector2(),ray=new T.Vector3();
  function reset(){target=new T.Vector3();distance=home;selected=-1;scroll=0;dirty=true;}
  function resize(){
    w=canvas.clientWidth; h=canvas.clientHeight; if(!w||!h)return;
    const previous=home;
    camera.aspect=w/h;
    home=Math.min(4800,oceanDistance(base,camera.aspect,camera.fov));
    controls.maxDistance=Math.max(2300,home*1.15);
    camera.updateProjectionMatrix();
    water.uniforms.aspect.value=camera.aspect;
    if(Math.abs(controls.getDistance()-previous)<1)camera.position.sub(controls.target).multiplyScalar(home/previous).add(controls.target);
    ratio=pixelRatio(w,h,compact?650000:1100000)*quality;
    renderer.setDrawingBufferSize(w,h,ratio);overlay.width=w*ratio;overlay.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
    field.uniforms.ratio.value=ratio;dirty=true;
  }
  resize();camera.position.z=home;controls.update();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function focus(i:number,cluster=false){
    selected=cluster?-1:i;near=new Set([i]);
    for(const {a,b} of links)if(a===i||b===i){near.add(a);near.add(b);}
    target=new T.Vector3().fromArray(base,i*3);distance=cluster?home*.52:Math.min(335,controls.getDistance());dirty=true;
  }
  function draw(){
    camera.updateMatrixWorld();cells.clear();ctx.clearRect(0,0,w,h);
    const zoom=home/controls.getDistance(),detail=graph?1:T.MathUtils.smoothstep(zoom,1.05,2.25);
    water.uniforms.time.value=time;water.uniforms.detail.value=detail;
    camera.getWorldDirection(water.uniforms.direction.value);
    field.uniforms.time.value=time;field.uniforms.strength.value=selected>=0?.04:.42-.36*detail;
    mat.uniforms.size.value=ratio*(nodes.length>180?21:34)*(1+.28*detail);
    for(let i=0;i<nodes.length;i++){
      coords[i*3]=base[i*3]+4*Math.sin(time*.35+base[i*3]*.01);
      coords[i*3+1]=base[i*3+1]+5*Math.sin(time*.29+i*.72);
      weight.setX(i,i===hover||i===selected?2.2:selected>=0&&!near.has(i)?.16:(nodes[i].is_project_summary?1.7:1)+.13*Math.sin(time+i));
      const p=screen[i].fromArray(coords,3*i).project(camera);
      p.x=(1+p.x)*w/2;p.y=(1-p.y)*h/2;
      if(Math.abs(p.z)>1||p.x<0||p.y<0||p.x>w||p.y>h)continue;
      const key=(p.x>>5)+65536*(p.y>>5);
      nextInCell[i]=cells.get(key)??-1;cells.set(key,i);
    }
    pos.needsUpdate=weight.needsUpdate=true;renderer.render(scene,camera);
    let count=0;
    for(const {a,b,gold} of links){
      const x=screen[a],y=screen[b],active=a===selected||b===selected||a===hover||b===hover;
      if(Math.abs(x.z)>1||Math.abs(y.z)>1)continue;
      if(!active&&(selected>=0||++count>(compact?70:140)+detail*(compact?160:340)))continue;
      const u=(x.x+y.x)/2+(x.y-y.y)*.14,v=(x.y+y.y)/2+(y.x-x.x)*.14;
      ctx.globalAlpha=active?.91:.23+.16*detail;ctx.strokeStyle=ctx.fillStyle=gold?'#f4d58d':'#76f5ff';
      ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.quadraticCurveTo(u,v,y.x,y.y);ctx.stroke();
      const t=(time*.16+a*.36)%1,s=1-t;
      ctx.fillRect(s*s*x.x+2*t*s*u+t*t*y.x,s*s*x.y+2*t*s*v+t*t*y.y,2,2);
    }
    ctx.font='500 13px system-ui';const boxes:number[][]=[];
    function label(i:number,force=false){
      if(i<0||boxes.length>=32)return;
      const p=screen[i];if(Math.abs(p.z)>1||p.x<0||p.x>w||p.y<55||p.y>h)return;
      const name=names[i],width=Math.min(w-16,widths[i] ||= ctx.measureText(name).width+18);
      const x=Math.max(8,Math.min(w-width-8,p.x-width/2)),y=p.y<110?p.y+15:p.y-40;
      if(boxes.some(([l,r,b])=>x<r+4&&x+width>l-4&&Math.abs(y-b)<30))return;
      boxes.push([x,x+width,y]);ctx.globalAlpha=force||labels?1:detail;
      ctx.fillStyle='#04161fee';ctx.beginPath();ctx.roundRect(x,y,width,25,7);ctx.fill();ctx.fillStyle=force?colors[i]:'#e6f1f4';ctx.fillText(name,x+9,y+17,width-18);
    }
    label(hover,true);label(selected,true);
    if(selected>=0)near.forEach(i=>label(i,true));else if(labels||detail>.15)for(let i=0;i<nodes.length;i++)label(i);
  }
  function loop(now:number){
    frame=requestAnimationFrame(loop);if(document.hidden)return;
    if(now+.75<deadline)return;
    const interval=1000/(quality<1?30:60);
    deadline=now-deadline>=interval?now+interval:deadline+interval;
    const dt=Math.min(80,now-last);last=now;
    const moving=!paused&&!reduced.matches;
    if(moving){
      time+=dt*.001;
      slow=dt>(quality<1?65:29)?slow+1:Math.max(0,slow-1);
      if(slow>30){
        if(quality<=.7){fallback();return;}
        quality=.7;resize();slow=0;
      }
    }
    const k=reduced.matches?1:1-Math.exp(-dt/105);
    if(target){
      const offset=camera.position.clone().sub(controls.target);controls.target.lerp(target,k);
      camera.position.copy(controls.target).add(offset.setLength(T.MathUtils.lerp(offset.length(),distance,k)));
      if(controls.target.distanceTo(target)<.1&&Math.abs(offset.length()-distance)<.1)target=null;dirty=true;
    }
    if(Math.abs(scroll)>.0001){
      const d=controls.getDistance(),next=T.MathUtils.clamp(d*Math.exp(scroll*k),controls.minDistance,controls.maxDistance);scroll*=1-k;
      ray.set(pointer.x,pointer.y,.5).unproject(camera).sub(camera.position).normalize();
      ray.multiplyScalar((d-next)/ray.dot(camera.getWorldDirection(new T.Vector3())));
      camera.position.add(ray);controls.target.add(ray);controls.target.addScaledVector(camera.getWorldDirection(new T.Vector3()),next-d);dirty=true;
    }
    if(controls.update()||dirty||(moving&&nodes.length>0)){
      try{draw();dirty=false;}catch{fallback();}
    }
  }
  function hit(e:PointerEvent){
    let best=e.pointerType==='touch'?24:15,index=-1;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let i=cells.get((e.offsetX>>5)+x+65536*((e.offsetY>>5)+y))??-1;i>=0;i=nextInCell[i]){
      const d=Math.hypot(screen[i].x-e.offsetX,screen[i].y-e.offsetY);if(d<best){best=d;index=i;}
    }return index;
  }
  const events=new AbortController(),opts={signal:events.signal};
  canvas.addEventListener('wheel',e=>{e.preventDefault();e.stopImmediatePropagation();target=null;
    pointer.set(2*e.offsetX/w-1,1-2*e.offsetY/h);scroll+=T.MathUtils.clamp(e.deltaY*(e.deltaMode?.035:.0014),-.45,.45);
  },{...opts,capture:true,passive:false});
  function cancelTap(){down=null;clearTimeout(timer);timer=0;}
  canvas.addEventListener('pointerdown',e=>{
    target=null;scroll=0;
    const touch=e.pointerType==='touch';
    controls.rotateSpeed=touch?.42:1;
    controls.zoomSpeed=touch?.85:1;
    controls.dampingFactor=touch?.24:.105;
    if(!e.isPrimary||e.button!==0)cancelTap();else down=e;
  },opts);
  canvas.addEventListener('pointercancel',cancelTap,opts);
  canvas.addEventListener('lostpointercapture',e=>{if(down?.pointerId===e.pointerId)cancelTap();},opts);
  canvas.addEventListener('pointermove',e=>{hover=e.buttons?-1:hit(e);canvas.style.cursor=hover>=0?'pointer':'grab';dirty=true;
    if(down && Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>(e.pointerType==='touch'?9:5))cancelTap();
    if(!reduced.matches&&!paused)field.uniforms.drift.value.set(2*e.offsetX/w-1,2*e.offsetY/h-1);
  },opts);
  canvas.addEventListener('pointerleave',()=>{hover=-1;dirty=true;},opts);
  canvas.addEventListener('pointerup',e=>{
    if(!down||down.pointerId!==e.pointerId)return;
    if(Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>(e.pointerType==='touch'?9:5)){cancelTap();return;}
    const i=hit(e);down=null;
    if(timer){clearTimeout(timer);timer=0;if(i>=0)focus(i,true);return;}
    if(i<0){selected=-1;dirty=true;return;}
    timer=window.setTimeout(()=>{timer=0;focus(i);open(nodes[i].id);},230);
  },opts);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){selected=-1;dirty=true;}},opts);
  frame=requestAnimationFrame(loop);
  return {configure(g:boolean,p:boolean,l:boolean,covered=false){
      graph=g;paused=p;labels=l;dirty=true;
      if(covered){cancelAnimationFrame(frame);frame=0;}
      else if(!frame){last=performance.now();deadline=0;frame=requestAnimationFrame(loop);}
    },reset,
    zoom(f:number){cancelTap();target=null;pointer.set(0,0);scroll=T.MathUtils.clamp(scroll-Math.log(f),-.9,.9);},
    dispose(){clearTimeout(timer);events.abort();cancelAnimationFrame(frame);observer.disconnect();controls.dispose();geo.dispose();mat.dispose();field.dispose();water.dispose();renderer.dispose();}};
}
