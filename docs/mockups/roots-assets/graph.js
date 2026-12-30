// One coordinate system for the painted fibers, moving Phaser lights and native controls.
function rootLayout(w, h, groups, selected, stem) {
  const {min, max, abs} = Math;
  const compact = w < 565;
  const phone = w < 450;
  const short = h < 440;
  const center = w / 2;
  const top = short ? stem + 15 : max(stem + (compact ? 28 : 12), h * .145);
  const span = h - top;
  const source = {x:center, y:stem - 1};
  const mid = top + span * (short ? .48 : .503);
  // Reserve space for filenames on both sides of the canvas, including the icon.
  const margin = w < 640 ? 128 : w < 740 ? 134 : 145;
  // The quieter side roots are additional files, outside the main fans of labels.
  const sideRoots = compact ? [[-.13,.422,6,0,5],[.13,.422,6,1,5]] : [
    [-.16,.42,7.5,0,5],[-.084,.45,5.5,0,6],[-.054,.35,7.4,0,7],[.081,.348,5.4,1,5],
    [-.023,.587,5.5,2,4],[-.067,.65,5.7,2,5],[.072,.665,5.6,3,4]
  ];
  const shoots = short ? [] : sideRoots.map(([dx,dy,r,category,index])=>({
    x:center+dx*w,y:top+dy*span,r,note:groups[category].notes[index]
  })).filter(p=>p.note);
  function sample(group, count) {
    const visible = group.notes.slice(0,count);
    if (group===selected.group && !visible.includes(selected) && !shoots.some(p=>p.note===selected)) {
      visible[visible.length-1]=selected;
    }
    return visible;
  }
  const branches = groups.slice(0,4).map((group, i) => {
    const sign = i % 2 ? 1 : -1;
    const lower = i >= 2;
    const distance = w * (compact ? .096 : lower ? .145 : .15);
    const title = {x:center + sign*w*(compact ? .258 : .285), y:lower ? mid : top};
    const first = title.y + (short ? 27 : max(38,span*(lower ? .081 : .07)));
    const last = short ? (lower ? h-18 : mid-27) : top + span*(lower ? .789 : .346);
    const hub = {x:center + sign*distance, y:short ? (first+last)/2 : max(title.y+42,top + span*(lower ? .59 : .217))};
    // On short screens keep the highlighted memory visible without stacking hit targets.
    const capacity = max(1,1+Math.floor((last-first)/(short ? 27 : 30)));
    const notes = sample(group,min(lower ? 4 : 5,capacity));
    const reach = min(w,(center-distance-margin)/(lower && !short ? .12 : .16));
    const leaves = notes.map((note,j) => {
      const t = notes.length===1 ? .5 : j/(notes.length-1);
      const y = first + (last-first)*t;
      const spread = lower && !short ? [.098,.12,.095,.048][j] : .16 - .073*abs(2*t-1)**1.6;
      const dx = compact ? max(28,w*(.095 - .023*abs(2*t-1))) : reach*spread;
      const x = hub.x + sign*dx;
      return {note,x,y,space:min(x,w-x),sign};
    });
    return {group,title,hub,sign,lower,leaves};
  });
  const archiveTitle = {x:center,y:h-(short ? 14 : min(30,span*.04))};
  const archived = sample(groups[4],short ? 1 : 3);
  const roots = archived.map((note,i)=>{
    const sign = short ? 0 : [-1,1,0][i];
    const x = center + sign*max(28,w*.063);
    const y = short ? h-44 : min(archiveTitle.y-32,top + span*[.883,.888,.853][i]);
    return {x,y,note,sign,space:min(x,w-x)};
  });
  const hubNotes = groups[5].notes;
  const inbox = hubNotes.length ? {x:center,y:top+span*.455,note:hubNotes.includes(selected)?selected:hubNotes[0]} : null;
  return {w,h,source,branches,roots,shoots,inbox,phone,compact,short,archiveTitle};
}

// Cache the detailed light, glow and dust as a texture. Only the signals move each frame.
function paintRoots(layout, focus, selected, ratio) {
  const {w,h,source,branches,roots,shoots,inbox,compact,phone,short} = layout;
  const {min,max,PI} = Math;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w*ratio);
  canvas.height = Math.round(h*ratio);
  const c = canvas.getContext('2d');
  c.scale(ratio,ratio);
  c.lineCap='round';
  const paths=[], lights=[];
  const scale = min(1.35,max(.7,min(w/820,h/610)));
  let seed=723;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function circle(p,r,fill,edge,width=1) {
    c.beginPath(); c.arc(p.x,p.y,r,0,2*PI);
    if(fill) { c.fillStyle=fill; c.fill(); }
    if(edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
  }
  function glow(p,r,color,alpha) {
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,color); g.addColorStop(.24,color+'99'); g.addColorStop(1,color+'00');
    c.save(); c.globalAlpha*=alpha; circle(p,r,g); c.restore();
  }
  function stroke(curve,color,width) {
    c.beginPath(); c.moveTo(curve[0],curve[1]);
    c.bezierCurveTo(...curve.slice(2));
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function point(curve,t) {
    const s=1-t;
    const axis=k=>s**3*curve[k]+3*s*s*t*curve[k+2]+3*s*t*t*curve[k+4]+t**3*curve[k+6];
    return {x:axis(0),y:axis(1)};
  }
  function fiber(curve,color,weight,main=false) {
    const line = scale*weight;
    for (const [f,a] of [[8,'07'],[5,'0b'],[3,'17'],[1.7,'3d'],[1,'cf']]) stroke(curve,color+a,line*f);
    if (main) {
      stroke(curve,'#ffffff8c',line*.32);
      for(let j=0;j<3;j++) {
        const b=curve.slice();
        b[2]+=(random()-.5)*19*scale;
        b[4]+=(random()-.5)*23*scale;
        b[5]+=(random()-.5)*11*scale;
        stroke(b,color+'7c',.78*scale);
      }
    }
    const dust = main ? 185 : 25;
    for(let j=0;j<dust;j++) {
      const p=point(curve,random());
      const d=(main ? 36 : 16)*scale*random()**2;
      p.x+=(random()-.5)*d; p.y+=(random()-.5)*d;
      circle(p,.24+random()**3*scale,random()>.68?'#e7fbff8a':color+'72');
    }
  }
  function node(p,r,tone,active=false) {
    glow(p,r*3.2,tone,.48);
    circle(p,r,tone,'#ffffff38',.8);
    if(active) {
      circle(p,r+3,null,tone+'be',1.15);
      circle(p,r+5,null,tone+'50',.8);
    }
  }
  function aura(branch,focused) {
    const {leaves,hub,sign,lower,group}=branch;
    if(!leaves.length) return;
    const color=group.tone;
    const rx=compact ? w*.123 : min(w*(lower ? .129 : .119),h*.204);
    const ry=min(h*(lower ? .142 : .151),rx*1.7);
    const x=hub.x+sign*rx*(lower ? .88 : 1.01);
    const y=hub.y+ry*(lower && !short ? .56 : -.025);
    c.save(); c.translate(x,y); c.scale(rx/100,ry/100);
    glow({x:0,y:0},145,color,focused ? .18 : .105);
    const g=c.createLinearGradient(0,-100,0,100);
    g.addColorStop(0,color+'03'); g.addColorStop(.3,color+'16'); g.addColorStop(.65,color+'0c'); g.addColorStop(1,color+'28');
    circle({x:0,y:0},100,g);
    const edge=c.createLinearGradient(0,-100,0,100);
    edge.addColorStop(0,color+'08'); edge.addColorStop(.19,color+'bb'); edge.addColorStop(.47,color+'38'); edge.addColorStop(.68,color+'8c'); edge.addColorStop(1,color+'db');
    c.globalAlpha*=focused ? .95 : .44;
    c.shadowBlur=focused ? 16 : 12; c.shadowColor=color;
    c.beginPath(); c.arc(0,0,100,sign<0 ? -1.25 : -2.35,sign<0 ? 3.96 : 2.97);
    c.strokeStyle=edge; c.lineWidth=focused ? 2.2 : 1.7; c.stroke();
    c.restore();
  }
  // Inactive side shoots and the fine gray roots beneath the live session.
  const cx=source.x, sy=source.y;
  const fork={x:cx,y:sy+(h-sy)*.671};
  const grey='#859aae';
  const dormant=[cx,sy,cx-10,sy+h*.26,cx+w*.065,sy+h*.44,fork.x,fork.y];
  stroke(dormant,grey+'52',3.5*scale);
  for(const p of roots) {
    const path=[fork.x,fork.y,fork.x-8,fork.y+h*.075,p.x,p.y-h*.132,p.x,p.y];
    stroke(path,grey+'65',1.4*scale);
    node(p,4.7*scale,p.note===selected ? '#bfcede' : '#435366',p.note===selected);
  }
  shoots.forEach((p,i)=>{
    const {note,r}=p, group=note.group, active=note===selected;
    const color=active ? group.tone : ['#8ccaff','#66568b','#ae8864','#61949e'][group.id];
    const curve=[cx,sy,cx,sy+(p.y-sy)*.66,p.x-(p.x-cx)*.24,p.y-(i===0?0:65)*scale,p.x,p.y];
    c.save(); c.globalAlpha=active ? 1 : i===0 ? .8 : .52;
    stroke(curve,color,1.6*scale); node(p,r*scale,color,active); c.restore();
    if(active) paths.push({curve,tone:color,group,note});
  });
  const selectedBranch=branches.find(b=>b.group===focus);
  for (const b of branches) {
    const {group,sign,lower,hub,leaves}=b;
    const focused=group===focus,tone=group.tone;
    const weight=focused ? 4.3 : lower ? 3.05 : 3.45;
    const startX=cx+sign*(lower ? 5 : 1)*scale;
    const curve=lower
      ? [startX,sy,cx-sign*.014*w,sy+(hub.y-sy)*.89,hub.x-sign*w*.095,hub.y-h*.104,hub.x,hub.y]
      : [startX,sy,cx+sign*.009*w,sy+(hub.y-sy)*.66,hub.x-sign*w*.107,hub.y,hub.x,hub.y];
    aura(b,focused);
    if(!leaves.length) { stroke(curve,tone+'4d',1.5);circle(hub,6,null,tone);continue; }
    fiber(curve,tone,weight,true);
    paths.push({curve,tone,group});
    for (const leaf of leaves) {
      const dx=leaf.x-hub.x,dy=leaf.y-hub.y;
      const path=[hub.x,hub.y,hub.x+dx*.46,hub.y+dy*.086,leaf.x-dx*.45,leaf.y,leaf.x,leaf.y];
      fiber(path,tone,leaf.note===selected ? 2 : 1.55);
      const r=(phone ? 7.8 : 7.45)*scale;
      node(leaf,r,tone,leaf.note===selected);
      paths.push({curve:path,tone,group,note:leaf.note});
    }
    glow(hub,39*scale,tone,.49);
    node(hub,8.5*scale,tone);
    if (focused) {
      circle(hub,16*scale,tone+'17',tone+'cf',1.5);
      circle(hub,22*scale,tone+'13',tone+'89',1.3);
    }
    lights.push({p:hub,tone,size:focused ? 60 : 46});
  }
  if(inbox) {
    const color='#b8d9ff';
    stroke([cx,sy,cx+9,sy+h*.21,cx-9,inbox.y-32,cx,inbox.y],color+'a1',1.3);
    node(inbox,6.5*scale,color,inbox.note===selected);
  }
  glow(source,36*scale,'#b7e9ff',.4);
  lights.push({p:source,tone:selectedBranch?.group.tone||'#bcdeff',size:56});
  return {canvas,paths,lights,scale};
}

async function createRoots(host,ready,onFrame) {
  const raw=atob(document.getElementById('phaser-bundle').textContent);
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const script=document.createElement('script');
  script.textContent=await new Response(stream).text();
  document.head.append(script);

  function flare(color) {
    const image=document.createElement('canvas');
    image.width=image.height=64;
    const c=image.getContext('2d');
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffff'); g.addColorStop(.11,'#eeffff');
    g.addColorStop(.23,color+'c4'); g.addColorStop(1,color+'00');
    c.fillStyle=g; c.fillRect(0,0,64,64);
    return image;
  }
  class RootScene extends Phaser.Scene {
    create() {
      this.elapsed=0;
      this.playing=false;
      this.speed=1;
      this.trails=true;
      this.loc=new Phaser.Math.Vector2();
      this.base=this.add.image(0,0,'__WHITE').setOrigin(0);
      this.pulses=this.add.container(0,0);
      ready(this);
    }
    light(tone) {
      if(!this.textures.exists(tone)) this.textures.addCanvas(tone,flare(tone));
      const sprite=this.add.image(0,0,tone);
      this.pulses.add(sprite);
      return sprite;
    }
    show(layout,focus,selected) {
      const {w,h}=layout;
      const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(2400000/(w*h)));
      const {canvas,paths,lights,scale}=paintRoots(layout,focus,selected,ratio);
      if (this.w!==w || this.h!==h) {
        this.w=w;this.h=h;
        this.scale.resize(canvas.width,canvas.height);
        this.cameras.main.setZoom(ratio).centerOn(w/2,h/2);
      }
      this.base.setTexture('__WHITE');
      if(this.textures.exists('fibers')) this.textures.remove('fibers');
      this.textures.addCanvas('fibers',canvas);
      this.base.setTexture('fibers').setDisplaySize(w,h);
      this.pulses.removeAll(true);
      this.hover=null;
      this.glows=lights.map(({p,tone,size})=>this.light(tone).setPosition(p.x,p.y).setDisplaySize(size*scale,size*scale));
      this.routes=paths.map(({curve,tone,group,note})=>{
        const path=new Phaser.Curves.CubicBezier(curve);
        const dots=Array.from({length:6},(_,i)=>this.light(tone).setScale(scale*(.36-i*.047)));
        return {path,group,note,dots,length:path.getLength(),active:focus===group};
      });
      this.refresh();
    }
    refresh() {
      this.frames=2;
      if(this.game.loop.started && !this.game.loop.running) this.game.loop.wake();
    }
    update(_,dt) {
      if(this.playing) this.elapsed=(this.elapsed+Math.min(dt,80)*this.speed/1000)%24;
      const t=this.elapsed;
      this.glows.forEach((light,i)=>light.setAlpha(.13+.07*Math.sin(t*3+i*2)));
      for (const {path,group,note,dots,length,active} of this.routes) {
        const hover=this.hover && (this.hover===group || this.hover===note || (!note && this.hover.group===group));
        const phase=(t+group.id*.91)%4;
        const index=note ? group.notes.indexOf(note) : 0;
        const u=hover ? 1-(t%1) : note ? (phase-1.52-index%5*.2)/1.38 : phase/1.58;
        for(let j=0;j<dots.length;j++) {
          const p=u+(hover ? 1 : -1)*j*3/length;
          const sprite=dots[j];
          sprite.setVisible((j===0 || this.trails) && p>=0 && p<=1);
          if (!sprite.visible) continue;
          path.getPointAt(p,this.loc);
          sprite.setPosition(this.loc.x,this.loc.y).setAlpha((1-.14*j)*(hover || active ? 1 : .72));
        }
      }
      onFrame(t);
      if (!this.playing && --this.frames<=0) this.game.loop.sleep();
    }
  }
  new Phaser.Game({type:Phaser.CANVAS,parent:host,width:host.clientWidth,height:host.clientHeight,
    transparent:true,banner:false,autoFocus:false,audio:{noAudio:true},input:false,
    scene:RootScene,fps:{target:60,limit:40}});
}
