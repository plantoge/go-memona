import {oceanLayout} from './ocean-layout.ts';
import {oceanParticles} from './ocean-particles.ts';
import type {GraphData} from './types';

export function pixelRatio(width:number,height:number,limit=1400000){
  return Math.min(1,Math.sqrt(limit/Math.max(1,width*height)),3072/Math.max(1,width,height));
}

// Redraw node traces only after a camera or selection change.
export function lightOcean(canvas:HTMLCanvasElement,overlay:HTMLCanvasElement,data:GraphData,open:(id:string)=>void){
  const sea=canvas.getContext('2d'),ctx=overlay.getContext('2d');
  if(!sea||!ctx)throw Error('Canvas unavailable');
  const {nodes,edges}=data, positions=oceanLayout(data);
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const links=edges.map(e=>[ids.get(e.from)!,ids.get(e.to)!]);
  const points=nodes.map(()=>({x:0,y:0}));
  const particles=oceanParticles(data,positions,4200);
  let w=0,h=0,z=1,x=0,y=0,hover=-1,graph=false,labels=false,paused=false,frame=0;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const drift=canvas.animate([{transform:'translateY(-1px)'},{transform:'translateY(1px)'}],{duration:16000,direction:'alternate',iterations:Infinity,easing:'ease-in-out'});
  function playback(){if(paused||motion.matches||document.hidden)drift.pause();else drift.play();}
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=pixelRatio(w,h);
    for(const c of [canvas,overlay]){c.width=Math.floor(w*ratio);c.height=Math.floor(h*ratio);}
    sea!.setTransform(ratio,0,0,ratio,0,0);ctx!.setTransform(ratio,0,0,ratio,0,0);
    requestDraw();
  }
  function currents(scale:number){
    if(!sea)return;
    sea.clearRect(0,0,w,h);
    const {xyz,rgb,sizes}=particles;
    for(let i=0;i<sizes.length;i++){
      const j=i*3,r=Math.max(1,sizes[i]*.65);
      sea!.fillStyle=rgb[j]>rgb[j+1]?'#ffce76':'#64faff';sea!.globalAlpha=rgb[j+1]*.74;
      sea.fillRect(w/2+x+xyz[j]*scale,h/2+y-xyz[j+1]*scale,r,r);
    }
  }
  function requestDraw(){if(!frame)frame=requestAnimationFrame(draw);}
  function draw(){
    frame=0;if(!ctx)return;
    ctx.clearRect(0,0,w,h);canvas.style.opacity=graph?'.23':'1';
    const s=z*Math.min(w/920,h/660);
    currents(s);
    points.forEach((p,i)=>{p.x=w/2+x+positions[i*3]*s;p.y=h/2+y-positions[i*3+1]*s;});
    ctx.strokeStyle='#76f5ff';let count=0;
    for(const [a,b] of links){
      const active=a===hover||b===hover;
      if(!active&&++count>(graph||z>=1.35?500:100))continue;
      const p=points[a],q=points[b];ctx.globalAlpha=active?.9:.25;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo((p.x+q.x)/2+(p.y-q.y)*.13,(p.y+q.y)/2,q.x,q.y);ctx.stroke();
    }
    ctx.globalAlpha=1;
    points.forEach(({x,y},i)=>{
      const n=nodes[i],r=i===hover?8:n.is_project_summary?6:4;
      const c=n.archived?'#83a5c2':n.is_project_summary?'#ffce76':n.kind==='skill'?'#91e1ff':'#65faff';
      ctx.fillStyle=c+'26';ctx.beginPath();ctx.arc(x,y,r*2,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r*.6,0,Math.PI*2);ctx.fill();
    });
    ctx.font='13px system-ui';const boxes:number[][]=[];
    function label(i:number){
      const p=points[i];if(!ctx||!p||p.x<0||p.x>w||p.y<65||p.y>h||boxes.length>=28)return;
      const text=nodes[i].title.slice(0,48),width=Math.min(w-12,ctx.measureText(text).width+16);
      const l=Math.max(6,Math.min(w-width-6,p.x-width/2)),t=p.y<106?p.y+12:p.y-36;
      if(boxes.some(([a,b,c])=>l<b&&l+width>a&&Math.abs(t-c)<26))return;
      boxes.push([l,l+width,t]);ctx.fillStyle='#061c29ee';ctx.fillRect(l,t,width,23);ctx.fillStyle='#e6f1f4';ctx.fillText(text,l+8,t+16,width-16);
    }
    label(hover);if(graph||labels||z>=1.6)points.forEach((_,i)=>label(i));
  }
  function zoom(f:number,u=w/2,v=h/2){
    const next=Math.min(10,Math.max(.45,z*f));x+=(u-w/2-x)*(1-next/z);y+=(v-h/2-y)*(1-next/z);z=next;requestDraw();
  }
  const events=new AbortController(),opts={signal:events.signal};
  const fingers=new Map<number,PointerEvent>();let start:PointerEvent|undefined;
  function hit(e:PointerEvent){let best=e.pointerType==='touch'?22:13,index=-1;points.forEach((p,i)=>{const d=Math.hypot(p.x-e.offsetX,p.y-e.offsetY);if(d<best){best=d;index=i;}});return index;}
  overlay.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.12),e.offsetX,e.offsetY);},{...opts,passive:false});
  overlay.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  overlay.addEventListener('pointerdown',e=>{overlay.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);start=fingers.size===1&&e.button===0?e:undefined;},opts);
  overlay.addEventListener('pointermove',e=>{
    const prev=fingers.get(e.pointerId);
    if(!prev){const i=hit(e);if(i!==hover){hover=i;overlay.style.cursor=i<0?'grab':'pointer';requestDraw();}return;}
    if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>(e.pointerType==='touch'?9:5))start=undefined;
    const other=[...fingers.values()].find(p=>p!==prev);
    if(other){
      const d=(p:PointerEvent)=>Math.max(24,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      zoom(Math.pow(d(e)/d(prev),.85),(prev.offsetX+other.offsetX)/2,(prev.offsetY+other.offsetY)/2);
      x+=(e.clientX-prev.clientX)/2;y+=(e.clientY-prev.clientY)/2;
    }
    else{x+=e.clientX-prev.clientX;y+=e.clientY-prev.clientY;requestDraw();}
    fingers.set(e.pointerId,e);
  },opts);
  overlay.addEventListener('pointerup',e=>{fingers.delete(e.pointerId);const i=hit(e);if(start?.pointerId===e.pointerId&&i>=0&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<(e.pointerType==='touch'?9:5))open(nodes[i].id);start=undefined;},opts);
  function cancel(e:PointerEvent){if(fingers.delete(e.pointerId))start=undefined;}
  overlay.addEventListener('pointercancel',cancel,opts);
  overlay.addEventListener('lostpointercapture',cancel,opts);
  overlay.addEventListener('pointerleave',()=>{hover=-1;requestDraw();},opts);
  document.addEventListener('visibilitychange',playback,opts);motion.addEventListener('change',playback,opts);
  const observer=new ResizeObserver(resize);observer.observe(canvas);playback();
  return {configure(g:boolean,p:boolean,l:boolean,covered=false){graph=g;paused=p;labels=l;playback();if(!covered)requestDraw();},zoom,
    reset(){x=y=0;z=1;requestDraw();},dispose(){events.abort();observer.disconnect();cancelAnimationFrame(frame);drift.cancel();}};
}
