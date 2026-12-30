import {pixelRatio} from './ocean-lite';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {GraphData} from './types';
import {oceanField} from './ocean-field';
import {oceanLayout,oceanDistance,oceanHeight,orientOcean} from './ocean-layout';
import {oceanWater} from './ocean-water';
import {planktonAtlas,planktonLabels,planktonRadius,planktonSize,planktonStyle,tileSize} from './ocean-plankton';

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
  let portrait=canvas.clientHeight>canvas.clientWidth*1.25;
  if(portrait)orientOcean(base,true);
  let field=oceanField(compact,data,base);scene.add(field.points);
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const links=edges.map(e=>({a:ids.get(e.from)!,b:ids.get(e.to)!,gold:e.type==='supersedes'}));
  const styles=nodes.map(planktonStyle);
  const atlas=new T.CanvasTexture(planktonAtlas());
  atlas.flipY=false;
  const geo=new T.BufferGeometry(), pos=new T.BufferAttribute(coords,3);
  // Draw project summaries last so nearby memories do not hide their gold cores.
  geo.setIndex(nodes.map((_,i)=>i).sort((a,b)=>styles[a].scale-styles[b].scale));
  geo.setAttribute('position',pos);
  geo.setAttribute('cell',new T.Float32BufferAttribute(styles.flatMap((s,i)=>[s.index,s.scale,i*2.4]),3));
  const weight=new T.Float32BufferAttribute(nodes.map(()=>1),1); geo.setAttribute('weight',weight);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
    size:{value:1},time:{value:0},atlas:{value:atlas},tile:{value:tileSize/atlas.image.width}},
    vertexShader:`attribute vec3 cell; attribute float weight; uniform float size,time;
      varying vec2 turn; varying float slot,opacity;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=size*cell.y*clamp(900./max(1.,-v.z),.87,1.22)*sqrt(weight);
        float angle=cell.z+.2*sin(time*.66+cell.z);
        turn=vec2(cos(angle),sin(angle));slot=cell.x;opacity=min(1.,weight*1.2);
      }`,
    fragmentShader:`uniform sampler2D atlas; uniform float tile;
      varying vec2 turn; varying float slot,opacity;
      void main(){
        vec2 p=gl_PointCoord-.5;
        if(dot(p,p)>.25)discard;
        vec2 uv=mat2(turn.x,turn.y,-turn.y,turn.x)*p+.5;
        vec4 pixel=texture2D(atlas,vec2((slot+uv.x)*tile,uv.y));
        gl_FragColor=vec4(pixel.rgb,pixel.a*opacity);
      }`});
  const plankton=new T.Points(geo,mat);plankton.renderOrder=1;scene.add(plankton);
  const screen=nodes.map(()=>new T.Vector3()), cells=new Map<number,number>();
  const radii=new Float32Array(nodes.length);
  let hitRange=1;
  const nextInCell=new Int32Array(nodes.length);
  const drawLabels=planktonLabels(ctx,nodes);
  let deadline=0;
  let w=0,h=0,home=1000,ratio=1,quality=1,time=0,last=0,frame=0,slow=0;
  let graph=false,paused=false,labels=false,dirty=true,hover=-1,selected=-1,near=new Set<number>();
  let target:T.Vector3|null=null,distance=0,scroll=0,down:PointerEvent|null=null,timer=0;
  const pointer=new T.Vector2(),ray=new T.Vector3();
  function reset(){target=new T.Vector3();distance=home;selected=-1;scroll=0;dirty=true;}
  function resize(){
    w=canvas.clientWidth; h=canvas.clientHeight; if(!w||!h)return;
    if(portrait!==(h>w*1.25)){
      portrait=!portrait;
      orientOcean(base,portrait);
      scene.remove(field.points);field.dispose();
      field=oceanField(compact,data,base);scene.add(field.points);
      target=null;scroll=0;controls.target.set(0,0,0);
      camera.position.set(0,0,home);
      controls.update();
    }
    const previous=home;
    camera.aspect=w/h;
    home=Math.min(4800,oceanDistance(base,camera.aspect,camera.fov,oceanHeight(w,h)));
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
    mat.uniforms.time.value=time;
    camera.getWorldDirection(water.uniforms.direction.value);
    field.uniforms.time.value=time;field.uniforms.strength.value=selected>=0?.04:.42-.36*detail;
    const size=planktonSize(nodes.length,w,detail);
    mat.uniforms.size.value=ratio*size;
    hitRange=1;
    for(let i=0;i<nodes.length;i++){
      coords[i*3]=base[i*3]+4*Math.sin(time*.35+base[i*3]*.01);
      coords[i*3+1]=base[i*3+1]+5*Math.sin(time*.29+i*.72);
      weight.setX(i,i===hover||i===selected?1.5:selected>=0&&!near.has(i)?.28:1+.07*Math.sin(time+i));
      const p=screen[i].fromArray(coords,3*i).applyMatrix4(camera.matrixWorldInverse);
      const perspective=T.MathUtils.clamp(900/Math.max(1,-p.z),.87,1.22);
      radii[i]=planktonRadius(size*styles[i].scale*perspective*Math.sqrt(weight.getX(i)));
      p.applyMatrix4(camera.projectionMatrix);
      p.x=(1+p.x)*w/2;p.y=(1-p.y)*h/2;
      if(Math.abs(p.z)>1||p.x<0||p.y<0||p.x>w||p.y>h)continue;
      hitRange=Math.max(hitRange,Math.ceil(radii[i]/32));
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
      ctx.lineWidth=active||nodes.length<=16?2:1;
      ctx.globalAlpha=active?.84:.31+.14*detail;ctx.strokeStyle=ctx.fillStyle=gold?'#ffca72':'#76f5ff';
      ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.quadraticCurveTo(u,v,y.x,y.y);ctx.stroke();
      const t=(time*.16+a*.36)%1,s=1-t;
      ctx.fillRect(s*s*x.x+2*t*s*u+t*t*y.x,s*s*x.y+2*t*s*v+t*t*y.y,2,2);
    }
    // The filaments live above WebGL. Clear their intersections with the
    // luminous cores in a single path before drawing labels.
    if(links.length){
      ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=1;ctx.beginPath();
      for(let i=0;i<screen.length;i++){
        const {x,y,z}=screen[i],r=radii[i];
        if(Math.abs(z)>1||x<0||x>w||y<0||y>h)continue;
        ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,2*Math.PI);
      }
      ctx.fill();ctx.globalCompositeOperation='source-over';
    }
    drawLabels(screen,w,h,size,hover,labels||detail>.25,selected,near);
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
    const minimum=e.pointerType==='touch'?24:15;
    let best=Infinity,index=-1;
    for(let x=-hitRange;x<=hitRange;x++)for(let y=-hitRange;y<=hitRange;y++)for(let i=cells.get((e.offsetX>>5)+x+65536*((e.offsetY>>5)+y))??-1;i>=0;i=nextInCell[i]){
      const d=Math.hypot(screen[i].x-e.offsetX,screen[i].y-e.offsetY);
      if(d<best&&d<=Math.max(minimum,radii[i])){best=d;index=i;}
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
    dispose(){clearTimeout(timer);events.abort();cancelAnimationFrame(frame);observer.disconnect();controls.dispose();geo.dispose();mat.dispose();atlas.dispose();field.dispose();water.dispose();renderer.dispose();}};
}
