import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {GraphData,GraphNode} from './types';
import {pixelRatio} from './ocean-lite';
import {oceanLayout,oceanDistance,oceanHeight,oceanSpacing,orientOcean} from './ocean-layout';
import {reefLabels} from './ocean-reef';
import {hash,liquidCurves,liquidDegrees,liquidLinks,liquidRadius} from './living-graph';

const RIPPLES=6;

export function livingAccent(n:GraphNode):[number,number,number]{
  if(n.archived)return [.35,.38,.45];
  if(n.is_project_summary)return [1,.77,.42];
  if(n.kind==='skill')return [.6,.45,1];
  if(n.kind==='decision')return [.49,.36,1];
  if(n.kind==='knowledge')return [.18,.48,1];
  return [.24,.9,1];
}

// Shared glossy black liquid shading: fake environment reflection, two
// specular lights and a blue/purple rim. Cheap enough for phones.
const common=`uniform float uTime,uMotion,uPointerStrength; uniform vec3 uPointer; uniform vec4 uRipple[${RIPPLES}];
  vec3 disturb(vec3 world,vec3 dir,float scale){
    vec3 away=world-uPointer; float d=length(away);
    world+=away/max(d,1e-3)*uPointerStrength*scale*.4*smoothstep(scale*5.,0.,d);
    for(int i=0;i<${RIPPLES};i++){
      vec4 r=uRipple[i]; float age=uTime-r.w;
      if(age<0.||age>1.8)continue;
      float dist=distance(world,r.xyz);
      world+=dir*sin((dist-age*240.)*.05)*exp(-age*2.)*exp(-dist*.004)*scale*.3;
    }
    return world;
  }`;
const shade=`varying vec3 vN,vView,vAccent; varying float vActive,vDim,vFlow;
  void main(){
    vec3 n=normalize(vN),v=normalize(vView);
    float facing=max(dot(n,v),0.),fres=pow(1.-facing,3.);
    vec3 r=reflect(-v,n);
    vec3 env=mix(vec3(.008,.01,.025),vec3(.11,.08,.30),smoothstep(-.3,.9,r.y))+vec3(.05,.22,.5)*pow(max(r.x,0.),5.);
    float s1=pow(max(dot(n,normalize(normalize(vec3(.4,.8,.6))+v)),0.),110.);
    float s2=pow(max(dot(n,normalize(normalize(vec3(-.7,-.25,.5))+v)),0.),45.);
    vec3 col=vec3(.01,.011,.018)+env*(.2+.8*fres)+s1*vec3(.9,.93,1.)+s2*vec3(.45,.36,1.)*.55;
    col+=fres*vec3(.3,.33,1.)*.55;
    col+=vAccent*(pow(facing,6.)*(.16+.6*vActive)+fres*.4*vActive+vFlow);
    gl_FragColor=vec4(col*(1.-.68*vDim),1.);
  }`;

export function living(canvas:HTMLCanvasElement,overlay:HTMLCanvasElement,data:GraphData,open:(id:string)=>void,fallback:()=>void){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true});
  renderer.setClearColor(0x03040a,1);
  renderer.debug.onShaderError=fallback;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,1,8000);
  scene.fog=null;
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.1;controls.minDistance=40;controls.maxDistance=2600;
  controls.touches.ONE=T.TOUCH.ROTATE;controls.touches.TWO=T.TOUCH.DOLLY_PAN;controls.screenSpacePanning=true;
  const ctx=overlay.getContext('2d')!;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=innerWidth<700||navigator.hardwareConcurrency<=4||((navigator as {deviceMemory?:number}).deviceMemory??8)<=4;
  const {nodes}=data,ids=nodes.map(n=>n.id),index=new Map(ids.map((id,i)=>[id,i]));
  const base=oceanLayout(data),spacing=Math.max(8,oceanSpacing(base),450/Math.sqrt(Math.max(1,nodes.length)));
  let portrait=canvas.clientHeight>canvas.clientWidth*1.25;
  if(portrait)orientOcean(base,true);
  const {links}=liquidLinks(data),degree=liquidDegrees(nodes.length,links);
  const radius=Float32Array.from(nodes,(n,i)=>liquidRadius(spacing,degree[i],!!n.is_project_summary));
  const ripples=Array.from({length:RIPPLES},()=>new T.Vector4(0,0,0,-99));
  const uniforms={uTime:{value:0},uMotion:{value:1},uPointer:{value:new T.Vector3(1e6,1e6,1e6)},uPointerStrength:{value:0},uRipple:{value:ripples}};

  // Nodes: one instanced draw call for every memory.
  const sphere=new T.IcosahedronGeometry(1,compact?2:3);
  const nodeGeo=new T.InstancedBufferGeometry();
  nodeGeo.index=sphere.index;nodeGeo.setAttribute('position',sphere.getAttribute('position'));
  nodeGeo.instanceCount=nodes.length;
  const center=new T.InstancedBufferAttribute(base,3);
  const active=new T.InstancedBufferAttribute(new Float32Array(nodes.length),1);
  const dim=new T.InstancedBufferAttribute(new Float32Array(nodes.length),1);
  nodeGeo.setAttribute('aCenter',center);
  nodeGeo.setAttribute('aRadius',new T.InstancedBufferAttribute(radius,1));
  nodeGeo.setAttribute('aPhase',new T.InstancedBufferAttribute(Float32Array.from(ids,id=>hash(id)*6.283),1));
  nodeGeo.setAttribute('aAccent',new T.InstancedBufferAttribute(Float32Array.from(nodes.flatMap(livingAccent)),3));
  nodeGeo.setAttribute('aActive',active);nodeGeo.setAttribute('aDim',dim);
  const nodeMat=new T.ShaderMaterial({uniforms,fragmentShader:shade,vertexShader:`${common}
    attribute vec3 aCenter,aAccent; attribute float aRadius,aPhase,aActive,aDim;
    varying vec3 vN,vView,vAccent; varying float vActive,vDim,vFlow;
    void main(){
      vec3 dir=normalize(position);
      float wob=sin(dir.x*3.1+uTime*.9+aPhase)*sin(dir.y*2.7-uTime*.7)*sin(dir.z*3.3+uTime*.5+aPhase);
      float r=aRadius*(1.+.03*sin(uTime*.8+aPhase)*uMotion)*(1.+.08*wob*uMotion)*(1.+.25*aActive);
      vec3 world=disturb(aCenter+dir*r,dir,aRadius);
      vec4 mv=modelViewMatrix*vec4(world,1.);gl_Position=projectionMatrix*mv;
      vN=normalize(normalMatrix*dir);vView=-mv.xyz;vAccent=aAccent;vActive=aActive;vDim=aDim;vFlow=0.;
    }`});
  const nodeMesh=new T.Mesh(nodeGeo,nodeMat);nodeMesh.frustumCulled=false;scene.add(nodeMesh);

  // Liquid tubes: a unit tube template bent along a Bézier curve on the GPU.
  const segments=compact?14:24,sides=compact?5:8,tube:number[]=[],tubeIndex:number[]=[];
  for(let s=0;s<=segments;s++)for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2;tube.push(s/segments,Math.cos(a),Math.sin(a));}
  for(let s=0;s<segments;s++)for(let k=0;k<sides;k++){
    const a=s*sides+k,b=s*sides+(k+1)%sides,c=a+sides,d=b+sides;tubeIndex.push(a,c,b,b,c,d);
  }
  const curves=liquidCurves(base,links,ids);
  const tubeGeo=new T.InstancedBufferGeometry();
  tubeGeo.setIndex(tubeIndex);tubeGeo.setAttribute('position',new T.Float32BufferAttribute(tube,3));
  tubeGeo.instanceCount=links.length;
  const curveAttr=new T.InstancedInterleavedBuffer(curves,12);
  ['aP0','aP1','aP2','aP3'].forEach((name,k)=>tubeGeo.setAttribute(name,new T.InterleavedBufferAttribute(curveAttr,3,k*3)));
  const tubeActive=new T.InstancedBufferAttribute(new Float32Array(links.length),1);
  const tubeDim=new T.InstancedBufferAttribute(new Float32Array(links.length),1);
  tubeGeo.setAttribute('aWidth',new T.InstancedBufferAttribute(Float32Array.from(links,l=>Math.min(radius[l.a],radius[l.b])*.32*l.strength),1));
  tubeGeo.setAttribute('aKind',new T.InstancedBufferAttribute(Float32Array.from(links,l=>l.type==='supersedes'?1:0),1));
  tubeGeo.setAttribute('aSeed',new T.InstancedBufferAttribute(Float32Array.from(links,l=>hash(ids[l.a]+ids[l.b])*6.283),1));
  tubeGeo.setAttribute('aActive',tubeActive);tubeGeo.setAttribute('aDim',tubeDim);
  const tubeMat=new T.ShaderMaterial({uniforms:{...uniforms,uGrow:{value:reduced.matches?1:0}},fragmentShader:shade,vertexShader:`${common}
    uniform float uGrow; attribute vec3 aP0,aP1,aP2,aP3; attribute float aWidth,aKind,aSeed,aActive,aDim;
    varying vec3 vN,vView,vAccent; varying float vActive,vDim,vFlow;
    vec3 bez(float t){float s=1.-t;return s*s*s*aP0+3.*s*s*t*aP1+3.*s*t*t*aP2+t*t*t*aP3;}
    void main(){
      float t=position.x*uGrow,s=1.-t;
      vec3 c=bez(t),tg=normalize(3.*s*s*(aP1-aP0)+6.*s*t*(aP2-aP1)+3.*t*t*(aP3-aP2)+1e-5);
      vec3 up=abs(tg.z)<.9?vec3(0.,0.,1.):vec3(0.,1.,0.);
      vec3 nn=normalize(cross(tg,up)),bb=cross(tg,nn);
      float mid=sin(3.14159*t);
      c+=(nn*sin(t*6.+uTime*.7+aSeed)+bb*cos(t*5.-uTime*.5+aSeed))*aWidth*.9*uMotion*mid;
      float ends=pow(abs(2.*t-1.),5.);
      float wave=sin((t-uTime*.12)*18.+aSeed);
      float r=aWidth*(.6+1.5*ends)*(1.+.22*wave*uMotion*mid)*(1.+.7*aActive);
      vec3 dir=nn*position.y+bb*position.z;
      vec3 world=disturb(c+dir*r,dir,aWidth*4.);
      vec4 mv=modelViewMatrix*vec4(world,1.);gl_Position=projectionMatrix*mv;
      vN=normalize(normalMatrix*dir);vView=-mv.xyz;
      vAccent=mix(vec3(.24,.9,1.),vec3(.55,.4,1.),aKind);vActive=aActive;vDim=aDim;
      float band=fract(t*2.-uTime*(.18+.12*aKind)+aSeed);
      vFlow=smoothstep(.9,1.,band)*(.25+.6*aActive)*uMotion;
    }`});
  const tubeMesh=new T.Mesh(tubeGeo,tubeMat);tubeMesh.frustumCulled=false;scene.add(tubeMesh);

  // Ambient micro particles: decorative, without memory IDs or picking.
  const dust=compact?600:2400,dustPos=new Float32Array(dust*3);
  for(let i=0;i<dust;i++){const k=hash('dust'+i),m=hash('dust-y'+i),z=hash('dust-z'+i);dustPos.set([(k-.5)*1800,(m-.5)*1200,(z-.5)*900],i*3);}
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(dustPos,3));
  const dustMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{...uniforms,uRatio:{value:1}},
    vertexShader:`uniform float uTime,uMotion,uRatio;varying float vA;
      void main(){vec3 p=position;p+=vec3(sin(uTime*.05+p.y*.01),cos(uTime*.04+p.x*.01),sin(uTime*.03+p.z*.01))*14.*uMotion;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uRatio*clamp(900./-mv.z,.6,3.)*1.6;vA=clamp(700./-mv.z,.15,.7);}`,
    fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.45,.55,1.),vA*smoothstep(.5,0.,d)*.5);}`});
  const dustPoints=new T.Points(dustGeo,dustMat);dustPoints.frustumCulled=false;scene.add(dustPoints);

  const screen=nodes.map(()=>new T.Vector3()),pxRadius=new Float32Array(nodes.length);
  const drawLabels=reefLabels(ctx,nodes);
  const neighbors=nodes.map(()=>[] as number[]),linkOf=links.map(()=>0);
  links.forEach(({a,b})=>{neighbors[a].push(b);neighbors[b].push(a);});
  let w=0,h=0,home=1000,ratio=1,quality=1,time=0,last=0,frame=0,slow=0,deadline=0,grow=reduced.matches?1:0;
  let paused=false,labels=false,dirty=true,hover=-1,selected=-1,near=new Set<number>(),press=0,pressing=-1;
  let target:T.Vector3|null=null,distance=0,scroll=0,down:PointerEvent|null=null,timer=0,longTimer=0,rippleSlot=0,pointerAge=99;
  const pointer=new T.Vector2(),ray=new T.Vector3(),plane=new T.Plane(),raycaster=new T.Raycaster();

  function ripple(i:number,strength=1){
    ripples[rippleSlot].set(base[3*i],base[3*i+1],base[3*i+2],time-(1-strength)*.6);rippleSlot=(rippleSlot+1)%RIPPLES;dirty=true;
  }
  function reset(){
    cancelTap();target=null;selected=hover=-1;near=new Set();scroll=0;
    controls.target.set(0,0,0);camera.position.set(0,0,home);controls.update();dirty=true;
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
    if(portrait!==(h>w*1.25)){
      portrait=!portrait;orientOcean(base,portrait);center.needsUpdate=true;
      curveAttr.set(liquidCurves(base,links,ids),0);curveAttr.needsUpdate=true;reset();
    }
    const previous=home;camera.aspect=w/h;
    home=Math.min(4800,oceanDistance(base,camera.aspect,camera.fov,oceanHeight(w,h)));
    controls.maxDistance=Math.max(2600,home*1.2);camera.updateProjectionMatrix();
    if(Math.abs(controls.getDistance()-previous)<1)camera.position.sub(controls.target).multiplyScalar(home/previous).add(controls.target);
    ratio=pixelRatio(w,h,compact?700000:1600000)*quality*Math.min(compact?1.5:2,devicePixelRatio||1);
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    overlay.width=w*ratio;overlay.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
    dustMat.uniforms.uRatio.value=ratio;dirty=true;
  }
  resize();camera.position.z=home;controls.update();
  const observer=new ResizeObserver(resize);observer.observe(canvas);

  function focus(i:number,cluster=false){
    selected=cluster?-1:i;near=new Set([i,...neighbors[i]]);
    target=new T.Vector3().fromArray(base,i*3);distance=cluster?home*.52:Math.min(Math.max(120,radius[i]*14),controls.getDistance());
    ripple(i);
  }
  const damp=(attr:T.InstancedBufferAttribute,i:number,goal:number,k:number)=>{
    const v=attr.getX(i),next=v+(goal-v)*k;if(Math.abs(next-v)>1e-4){attr.setX(i,next);return true;}return false;
  };
  function draw(dt:number){
    const k=reduced.matches?1:1-Math.exp(-dt/110);
    let changed=false;
    const focusSet=selected>=0||hover>=0?new Set([...near,hover]):null;
    for(let i=0;i<nodes.length;i++){
      const goal=i===hover||i===selected?1:i===pressing?-.25*press:near.has(i)&&selected>=0?.35:0;
      changed=damp(active,i,goal,k)||changed;
      changed=damp(dim,i,selected>=0&&!near.has(i)?1:0,k)||changed;
    }
    links.forEach(({a,b},j)=>{
      const on=a===hover||b===hover||a===selected||b===selected;
      linkOf[j]=on?1:0;
      changed=damp(tubeActive,j,on?1:0,k)||changed;
      changed=damp(tubeDim,j,selected>=0&&!on?1:0,k)||changed;
    });
    if(changed){active.needsUpdate=dim.needsUpdate=tubeActive.needsUpdate=tubeDim.needsUpdate=true;dirty=true;}
    if(grow<1){grow=Math.min(1,grow+dt/700);tubeMat.uniforms.uGrow.value=1-Math.pow(1-grow,3);dirty=true;}
    pointerAge+=dt;
    const goalStrength=pressing>=0?-1.2*press:pointerAge<900?.6:0;
    uniforms.uPointerStrength.value+=(goalStrength-uniforms.uPointerStrength.value)*k;
    uniforms.uTime.value=time;uniforms.uMotion.value=reduced.matches?0:1;
    camera.updateMatrixWorld();renderer.render(scene,camera);
    ctx.clearRect(0,0,w,h);
    const unit=h*camera.projectionMatrix.elements[5]/2;
    let mean=0;
    for(let i=0;i<nodes.length;i++){
      const p=screen[i].fromArray(base,i*3).applyMatrix4(camera.matrixWorldInverse);
      pxRadius[i]=radius[i]*unit/Math.max(1,-p.z)*(1+.25*active.getX(i));mean+=pxRadius[i];
      p.applyMatrix4(camera.projectionMatrix);p.x=(1+p.x)*w/2;p.y=(1-p.y)*h/2;
    }
    const zoom=home/controls.getDistance();
    void focusSet;
    drawLabels(screen,w,h,4*mean/Math.max(1,nodes.length),hover,labels||zoom>1.6,selected,near);
  }
  function hit(e:PointerEvent){
    const minimum=e.pointerType==='touch'?22:12;let best=Infinity,found=-1;
    for(let i=0;i<nodes.length;i++){
      const s=screen[i];if(Math.abs(s.z)>1)continue;
      const d=Math.hypot(s.x-e.offsetX,s.y-e.offsetY);
      if(d<=Math.max(minimum,pxRadius[i])&&s.z<best){best=s.z;found=i;}
    }
    return found;
  }
  function pointerWorld(e:PointerEvent){
    raycaster.setFromCamera(new T.Vector2(2*e.offsetX/w-1,1-2*e.offsetY/h),camera);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),controls.target);
    raycaster.ray.intersectPlane(plane,uniforms.uPointer.value);pointerAge=0;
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
      if(slow>40){if(quality<=.6){fallback();return;}quality=.6;resize();slow=0;}
    }
    if(pressing>=0)press=Math.min(1,press+dt/500);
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
    if(controls.update()||dirty||moving||pointerAge<1500){
      try{draw(dt);dirty=false;}catch{fallback();}
    }
  }

  const events=new AbortController(),opts={signal:events.signal};
  function cancelTap(){down=null;clearTimeout(timer);timer=0;clearTimeout(longTimer);longTimer=0;release();}
  function release(){if(pressing>=0){ripple(pressing,Math.max(.4,press));pressing=-1;press=0;}}
  canvas.addEventListener('wheel',e=>{e.preventDefault();e.stopImmediatePropagation();target=null;
    pointer.set(2*e.offsetX/w-1,1-2*e.offsetY/h);scroll+=T.MathUtils.clamp(e.deltaY*(e.deltaMode?.035:.0014),-.45,.45);
  },{...opts,capture:true,passive:false});
  canvas.addEventListener('pointerdown',e=>{
    target=null;scroll=0;
    const touch=e.pointerType==='touch';
    controls.rotateSpeed=touch?.42:1;controls.zoomSpeed=touch?.85:1;controls.dampingFactor=touch?.22:.1;
    if(!e.isPrimary||e.button!==0){cancelTap();return;}
    down=e;pointerWorld(e);
    const i=hit(e);
    if(i>=0)longTimer=window.setTimeout(()=>{longTimer=0;pressing=i;press=0;controls.enabled=false;},450);
  },opts);
  canvas.addEventListener('pointercancel',()=>{controls.enabled=true;cancelTap();},opts);
  canvas.addEventListener('lostpointercapture',e=>{if(down?.pointerId===e.pointerId){controls.enabled=true;cancelTap();}},opts);
  canvas.addEventListener('pointermove',e=>{
    hover=e.buttons?hover:hit(e);canvas.style.cursor=hover>=0?'pointer':'grab';dirty=true;
    if(!reduced.matches&&!paused)pointerWorld(e);
    if(down&&pressing<0&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>(e.pointerType==='touch'?9:5))cancelTap();
  },opts);
  canvas.addEventListener('pointerleave',()=>{hover=-1;pointerAge=900;dirty=true;},opts);
  canvas.addEventListener('pointerup',e=>{
    controls.enabled=true;
    if(pressing>=0){down=null;release();return;}
    clearTimeout(longTimer);longTimer=0;
    if(!down||down.pointerId!==e.pointerId)return;
    if(Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>(e.pointerType==='touch'?9:5)){cancelTap();return;}
    const i=hit(e);down=null;
    if(timer){clearTimeout(timer);timer=0;if(i>=0)focus(i,true);return;}
    if(i<0){selected=-1;near=new Set();dirty=true;return;}
    timer=window.setTimeout(()=>{timer=0;focus(i);open(nodes[i].id);},230);
  },opts);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){selected=-1;near=new Set();dirty=true;}},opts);
  frame=requestAnimationFrame(loop);

  return {configure(_graph:boolean,p:boolean,l:boolean,covered=false){
      paused=p;labels=l;dirty=true;
      if(covered){cancelAnimationFrame(frame);frame=0;}
      else if(!frame){last=performance.now();deadline=0;frame=requestAnimationFrame(loop);}
    },reset,
    focus(id:string){const i=index.get(id);if(i===undefined)return false;focus(i);return true;},
    zoom(f:number){cancelTap();target=null;pointer.set(0,0);scroll=T.MathUtils.clamp(scroll-Math.log(f),-.9,.9);},
    dispose(){cancelTap();events.abort();cancelAnimationFrame(frame);observer.disconnect();controls.dispose();
      sphere.dispose();nodeGeo.dispose();nodeMat.dispose();tubeGeo.dispose();tubeMat.dispose();dustGeo.dispose();dustMat.dispose();renderer.dispose();}};
}
