// Coordinates are shared by the axons, the illustrated sprites and the HTML buttons.
function neuralLayout(w,h,count,top,bottom) {
  const short = h <= 540, narrow = w <= 620 && h > w;
  const span = Math.max(128,bottom-top);
  // Portrait stacks four rows. Leave room for the label and the vertical drift of both neighbours.
  const rowLimit=narrow && count>4 ? (span*.23-30)/.91 : span*.245;
  const size = Math.min(w * (narrow ? .239 : .131), rowLimit, 200);
  const r = size*.385;
  const head = Math.min(w * (narrow ? .37 : .235), span * .42, 365);
  const root = {x:w/2, y:top + span*.437};
  const joints = [0,1,2,3].map(i => {
    const sign = i%2 ? 1 : -1, low = i>=2;
    const x = root.x + sign*w*(low ? .175 : .192);
    const y = top + span*(low ? (i===2 ? .662 : .622) : (i===0 ? .377 : .35));
    return {x,y,sign,low};
  });
  const positions = [
    [.316,.14], [.684,.14], [.136,.705], [.86,.681],
    [.128,.332], [.87,.31], [.333,.848], [.682,.861]
  ];
  const leaves = positions.slice(0,count).map(([nx,ny],i) => {
    if (narrow) {
      nx=[.272,.728,.203,.797,.173,.827,.29,.71][i];
      ny=[.09,.09,.615,.615,.32,.32,.845,.845][i];
    }
    const x = w*nx;
    const y = Math.max(top+r,Math.min(bottom-r-(short ? 24 : 37),top+span*ny));
    const label = Math.min(236,2*Math.min(x,w-x)-12,w*(narrow ? .41 : .24));
    return {x,y,size,label,joint:i%4,index:i};
  });
  if (count<=4) {
    leaves.forEach((p,i)=>{
      const dir = i%2 ? 1:-1;
      p.x = root.x + dir*w*(narrow ? .28 : .303);
      p.y = top+span*(i<2 ? .243 : .724);
      p.label = Math.min(w*(narrow ? .39 : .34),258);
      p.size = Math.min(size*1.19,span*.3);
    });
  }
  return {w,h,head,root,joints,leaves,narrow};
}

async function createNeuralMap(host, spirit, colors, ready) {
  const data = atob(document.getElementById('phaser-bundle').textContent);
  const bytes = Uint8Array.from(data, char => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const script = document.createElement('script');
  script.textContent = await new Response(stream).text();
  document.head.append(script);

  const {sin,cos,PI,min,max} = Math;
  const bezier=(a,x1,y1,x2,y2,b)=>new Phaser.Curves.CubicBezier([a.x,a.y,x1,y1,x2,y2,b.x,b.y]);

  function network(layout,items) {
    const {w,h,root,joints,leaves,head,narrow}=layout;
    const {canvas,c,oval,glow,rand,star}=Ocean.paint(w,h,min(1.5,Math.sqrt(1800000/(w*h))));
    const signals=[], sparks=[];
    function stroke(path,color,width) {
      c.beginPath();c.moveTo(path.p0.x,path.p0.y);
      c.bezierCurveTo(path.p1.x,path.p1.y,path.p2.x,path.p2.y,path.p3.x,path.p3.y);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    function fiber(path,tone,weight) {
      for (const [factor,alpha] of [[11,'07'],[6,'10'],[3,'26'],[1.6,'62'],[1,'ed']]) {
        stroke(path,tone+alpha,factor*weight);
      }
      const {p0,p1,p2,p3}=path;
      for (let i=0;i<6;i++) {
        const a=(rand()-.5)*weight*16,b=(rand()-.5)*weight*19;
        stroke(bezier(p0,p1.x+a,p1.y+b,p2.x-b,p2.y-a,p3),tone+'99',.65+rand()*.62);
      }
      stroke(path,'#ffffffe0',weight*.36);
      const dust=path.getLength()*.69;
      for(let i=0;i<dust;i++) {
        const p=path.getPoint(rand()),d=weight*(1+rand()*9),r=.22+rand()**2*1.25;
        oval(p.x+(rand()-.5)*d,p.y+(rand()-.5)*d,r,r,rand()>.5?'#fff9efad':tone+'c3');
      }
    }
    function synapse(point,tone,r) {
      glow(point.x,point.y,r*5.7,tone,.8);
      oval(point.x,point.y,r*1.6,r*1.6,tone+'36');
      c.strokeStyle=tone+'b6';c.lineWidth=1;c.stroke();
      oval(point.x,point.y,r,r,tone);
      oval(point.x,point.y,r*.58,r*.58,'#fffff6');
      star(point.x,point.y,r*1.28,'white');
    }
    function dendrite(from,dx,dy,tone,weight) {
      const tip={x:from.x+dx,y:from.y+dy};
      const sprout=bezier(from,from.x+dx*.65,from.y,tip.x-dx*.17,tip.y-dy*.25,tip);
      stroke(sprout,tone+'48',3.2*weight);stroke(sprout,tone+'df',1.13*weight);
      const mid=sprout.getPoint(.53);
      const end={x:mid.x+dx*.68,y:mid.y-dy*.25};
      stroke(bezier(mid,mid.x+dx*.22,mid.y+dy*.2,end.x-dx*.18,end.y,end),tone+'a6',.95*weight);
      synapse(tip,tone,(1.7+rand()*2.15)*weight);synapse(end,tone,1.24*weight);
      sparks.push({point:tip,tone,weight});
    }
    for(const [i,joint] of joints.entries()) {
      const ends=leaves.filter(l=>l.joint===i);
      if(!ends.length) continue;
      const {x,y,low,sign}=joint;
      const tone=items[i].tone;
      const start={x:root.x+sign*head*(low ? .12 : .29),y:root.y+head*.137};
      const trunk=low
        ? bezier(start,start.x+sign*head*.035,start.y+head*.45,x-sign*w*.058,y-head*.085,joint)
        : bezier(start,start.x+sign*head*.35,start.y+head*.07,x+sign*w*.02,y+head*.22,joint);
      const weight=narrow?2.4:3.65;
      fiber(trunk,tone,weight);
      signals.push({path:trunk,i,lead:true,tone});
      // Tapering dendrites end in much smaller pinpricks of light.
      for(let j=0;j<7;j++) {
        const from=j<4?joint:trunk.getPoint(.31+rand()*.5);
        const dx=sign*(.012+rand()*.086)*w*(j===3 || j===6?-1:1);
        const dy=(j%2?1:-1)*(.025+rand()*.114)*min(h,w);
        dendrite(from,dx,dy,tone,narrow ? .76 : 1);
      }
      for(const leaf of ends) {
        const dx=leaf.x-x,dy=leaf.y-y;
        const color=items[leaf.index].tone;
        const bend=(low ? -1 : 1)*min(Math.abs(dx)*.38,head*.29);
        const path=bezier(joint,x+dx*.44,y+dy*.035+bend,leaf.x-dx*.35-sign*head*.047,leaf.y-dy*.24-bend,leaf);
        fiber(path,color,weight*.62);
        if(Math.abs(dx)>100) {
          for(const dir of [-1,1]) {
            dendrite(path.getPoint(.28+rand()*.22),dx*(.14+rand()*.16),dir*head*(.08+rand()*.16),color,.79);
          }
        }
        signals.push({path,i,lead:false,tone:color,index:leaf.index});
      }
      synapse(joint,tone,narrow?5.7:9.7);
      sparks.push({point:joint,tone,weight:narrow ? 1.1 : 2});
    }
    return {canvas,signals,sparks};
  }

  class OceanMap extends Phaser.Scene {
    create() {
      this.elapsed=1.3;
      this.hover=-1;
      this.paused=false;
      this.ratio=1;
      this.surge=-10;
      this.pointer={x:0,y:0};
      this.coords=new Phaser.Math.Vector2();
      this.page=this.add.container(0,0).setDepth(1);
      this.textures.addCanvas('jelly',Ocean.jelly());
      this.textures.addCanvas('happy',Ocean.jelly(true));
      this.textures.addCanvas('dart',Ocean.dart());
      this.textures.addCanvas('air',Ocean.mote('#ffffff',true));
      this.textures.addCanvas('shine',Ocean.mote('#fff2a3'));
      colors.forEach(tone=>this.textures.addCanvas(tone,Ocean.mote(tone)));
      for(let i=0;i<2;i++) this.textures.addCanvas('ribbon'+i,Ocean.ribbon(i?'#7eecff':'#e5a6ff'));
      this.bell=this.add.image(0,0,'jelly').setDepth(4);
      this.starlight=this.add.image(0,0,'shine').setDepth(5);
      this.tails=Array.from({length:7},(_,i)=>this.add.image(0,0,'ribbon'+i%2).setOrigin(.5,0).setDepth(2));
      this.motes=Array.from({length:85},(_,i)=>this.add.image(0,0,i%3?'shine':'air').setDepth(i%2?-1:5));
      this.school=Array.from({length:8},()=>this.add.image(0,0,'dart').setDepth(-1));
      this.ripple=this.add.circle(0,0,1).setDepth(3);
      ready(this);
    }

    replaceImage(name,canvas,depth) {
      if(this[name]) {
        this[name].destroy();
        this.textures.remove(name);
      }
      this.textures.addCanvas(name,canvas);
      this[name]=this.add.image(0,0,name).setOrigin(0).setDisplaySize(this.w,this.h).setDepth(depth);
    }

    display(layout,items,enter) {
      this.layout=layout;
      const {w,h,root,head,leaves}=layout;
      this.hover=-1;
      this.tweens.killAll();
      this.page.removeAll(true);
      if(w!==this.w || h!==this.h) {
        this.w=w;this.h=h;
        this.ratio=min(window.devicePixelRatio||1,2,Math.sqrt(2000000/(w*h)));
        this.scale.resize(Math.round(w*this.ratio),Math.round(h*this.ratio));
        this.replaceImage('sea',Ocean.sea(w,h),-3);
        this.replaceImage('reef',Ocean.reef(w,h),-.5);
      }
      this.cameras.main.setZoom(this.ratio).centerOn(w/2,h/2);
      const {canvas,signals,sparks}=network(layout,items);
      this.replaceImage('fibers',canvas,0);
      this.sparks=sparks.map(({point,tone,weight})=>{
        const sprite=this.add.image(point.x,point.y,tone).setScale(weight*.72);
        this.page.add(sprite);
        return sprite;
      });
      this.packets=signals.map(s=>{
        const trail=Array.from({length:7},(_,j)=>this.add.image(0,0,j?s.tone:'shine'));
        this.page.add(trail);
        return {...s,trail,length:s.path.getLength()};
      });
      this.orbs=leaves.map((p,i)=>{
        const {note,tone,button}=items[i];
        const key=`orb${note.type}${tone}`;
        if(!this.textures.exists(key)) this.textures.addCanvas(key,Ocean.bubble(note.type,tone));
        const sprite=this.add.image(p.x,p.y,key);
        this.page.add(sprite);
        const orb={...p,sprite,button,scale:1,enter:1};
        if(enter && !this.paused) {
          orb.enter=0;
          this.tweens.add({targets:orb,enter:1,duration:630,delay:45*i,ease:'Back.Out'});
        }
        return orb;
      });
      spirit.style.width=`${max(48,head*.82)}px`;
      spirit.style.height=`${max(44,head*.54)}px`;
      this.ripple.setPosition(root.x,root.y);
      this.paint(0);
      this.wake();
    }

    pulse() {
      if(this.paused) return;
      this.surge=this.elapsed;
      this.wake();
    }
    focus(index) {
      if(this.paused) return;
      const orb=this.orbs[index],cam=this.cameras.main;
      this.tweens.killTweensOf(cam);
      this.tweens.add({targets:cam,zoom:this.ratio*(orb?1.22:1),
        scrollX:(this.w-cam.width)/2+(orb?(orb.x-this.w/2)*.21:0),
        scrollY:(this.h-cam.height)/2+(orb?(orb.y-this.h/2)*.21:0),
        duration:510,ease:'Cubic.Out'});
    }
    wake() {
      this.settle=2;
      if(this.game.loop.started && !this.game.loop.running) this.game.loop.wake();
    }
    pause(value) {
      this.paused=value;
      if(value) {
        this.tweens.killAll();
        this.orbs.forEach(o=>{o.enter=1;o.scale=1;});
        this.cameras.main.setZoom(this.ratio).centerOn(this.w/2,this.h/2);
      }
      this.wake();
    }

    position(button,x,y) {
      const cam=this.cameras.main, zoom=cam.zoom/this.ratio;
      const left=(x-cam.scrollX-cam.width/2)*zoom+this.w/2;
      const top=(y-cam.scrollY-cam.height/2)*zoom+this.h/2;
      button.style.transform=`translate3d(${left}px,${top}px,0)`;
    }

    paint(dt) {
      const t=this.elapsed,{w,h,root,head}=this.layout;
      const since=t-this.surge, wave=since<2.7;
      const beat=sin(t*2.2), bob=sin(t*1.52)*head*.041;
      const x=root.x+sin(t*.81)*head*.022+this.pointer.x*head*.036;
      const y=root.y+bob+this.pointer.y*head*.026;
      const bounce=wave ? sin(since*8)*Math.exp(-since*2)*.17 : 0;
      const expression=since<.72 || t%6.8<.16 ? 'happy' : 'jelly';
      if(this.bell.texture.key!==expression) this.bell.setTexture(expression);
      this.bell.setPosition(x,y).setDisplaySize(head*(1+beat*.039+bounce),head*.75*(1-beat*.047+bounce));
      this.bell.rotation=.028*sin(t*1.13);
      const shine=head*((wave || this.hover===-2 ? .36 : .17)+beat*.06);
      this.starlight.setPosition(x,y-head*.155).setDisplaySize(shine,shine).setAlpha(.72+beat*.21);
      this.tails.forEach((sprite,i)=>{
        const n=i-3;
        sprite.setPosition(x+n*head*.079,y+head*.094);
        sprite.setDisplaySize(head*.155,head*(.73-Math.abs(n)*.092+.062*sin(t*1.44+i)));
        sprite.rotation=-n*.104+.124*sin(t*1.55+i*.88);
        sprite.setAlpha(i%2 ? .73 : .92);
      });
      this.position(spirit,x,y);
      this.ripple.setVisible(since<1.6);
      if(since<1.6) {
        this.ripple.setRadius(head*(.32+since*.96)).setStrokeStyle(2.4,0xbbffff,.85*(1-since/1.6));
      }
      this.sparks.forEach((star,i)=>{
        const twinkle=(.5+.5*sin(t*2.75+i*5.6))**3;
        star.setAlpha(wave ? .5+.45*twinkle : .09+.68*twinkle);
      });
      for (const {path,i,lead,length,trail,index} of this.packets) {
        const active=this.hover>=0 && (lead ? this.orbs[this.hover].joint===i : index===this.hover);
        const phase=wave?since:(t+i*.77)%3.25;
        const fraction=active && !wave ? 1-(t*1.35)%1 : lead ? phase/1.43 : (phase-1.38)/1.22;
        for(let j=0;j<trail.length;j++) {
          const light=trail[j],at=fraction+(active && !wave ? 1 : -1)*j*3.5/length;
          light.setVisible(at>=0 && at<=1);
          if(!light.visible) continue;
          const pos=path.getPointAt(at,this.coords);
          light.setPosition(pos.x,pos.y).setScale((wave || active ? 1.26 : .93)*(1-j*.12));
          light.setAlpha((1-j*.133)*min(1,at*12,(1-at)*12));
        }
      }
      this.orbs.forEach((orb,i)=>{
        const ox=orb.x+sin(.76*t+i*2.38)*min(6,orb.size*.037);
        const oy=orb.y+cos(1.07*t+i*1.72)*min(9,orb.size*.053);
        const pulse=wave ? .16*Math.exp(-((since-2.41)**2)/.048) : 0;
        orb.scale+=((i===this.hover?1.13:1)-orb.scale)*min(1,dt*.012);
        const size=orb.size*orb.enter*(orb.scale+pulse+.016*sin(t*1.8+i));
        orb.sprite.setPosition(ox,oy).setDisplaySize(size,size).setAlpha(min(1,orb.enter));
        orb.sprite.rotation=sin(t*.75+i)*.052;
        this.position(orb.button,ox,oy);
      });
      this.motes.forEach((sprite,i)=>{
        const nx=((i*.618+.142)%1)*w+sin(t*.55+i)*18-this.pointer.x*(i%5)*4;
        const ny=h+20-((i*.3721*h+t*(7+i%12))%(h+40));
        sprite.setPosition(nx,ny).setAlpha(.52+.42*sin(t*1.35+i*1.7));
        sprite.setScale((.09+i%8*.056)*(i%3 ? .94 : .7));
      });
      this.school.forEach((fish,i)=>{
        const dir=i<5?1:-1,n=i%5;
        const a=(t*(dir>0?21:14)+w*(dir>0 ? .21 : .34)+n*41)%(w+310)-155;
        const scale=(.26+.06*(n%3))*min(1.3,w/710);
        fish.setPosition(dir>0?a:w-a,h*(dir>0 ? .818 : .224)+sin(t*1.36+n)*9+cos(n*2)*17);
        fish.setScale(dir*scale*(1+.108*sin(t*6+i)),scale).setAlpha(.73);
        fish.rotation=sin(t*1.36+n)*.12;
      });
    }
    update(_,dt) {
      if(!this.paused) this.elapsed+=min(dt,50)/1000;
      this.paint(this.paused?0:dt);
      if(this.paused && --this.settle<=0) this.game.loop.sleep();
    }
  }
  new Phaser.Game({
    type:Phaser.CANVAS,parent:host,width:host.clientWidth,height:host.clientHeight,
    backgroundColor:'#101736',banner:false,autoFocus:false,audio:{noAudio:true},
    input:false,scene:OceanMap,fps:{target:60,limit:40}
  });
}
