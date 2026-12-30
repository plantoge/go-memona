// A single cached field of filaments; Phaser moves the light along each orbit.
export function space(Phaser, host, paused) {
  class Orbit extends Phaser.Scene {
    create() {
      const size=1100, r=size/2;
      const field=document.createElement('canvas');
      field.width=field.height=size;
      const c=field.getContext('2d');
      c.translate(r,r);
      const tau=Math.PI*2;
      this.orbits=[];
      this.clock=0;
      for(let i=0;i<144;i++) {
        const a=i*tau/144;
        const point=t=>{
          const radius=260+72*Math.cos(3*t+a)+32*Math.sin(2*t-a)+36*Math.cos(a);
          return [radius*Math.cos(t)+42*Math.sin(a),radius*Math.sin(t)+48*Math.cos(a)];
        };
        c.beginPath();
        for(let j=0;j<=320;j++)c.lineTo(...point(tau*j/320));
        c.strokeStyle=i%3?'#53ebdb38':'#c7adff70';
        c.lineWidth=i%12?1:2.5;
        c.stroke();
        if(i%4===0)this.orbits.push(point);
      }
      for(let i=0;i<700;i++){
        const t=i*2.4,d=80+Math.sqrt(i/700)*430;
        c.fillStyle=`rgba(163,227,255,${.6*(1-i/700)})`;
        c.fillRect(d*Math.cos(t),d*Math.sin(t),2,2);
      }
      this.textures.addCanvas('orbit',field);
      this.ring=this.add.image(0,0,'orbit');
      this.dots=this.orbits.map((_,i)=>this.add.circle(0,0,i%3?2:3,i%2?0xb6fff0:0xffddbc));
      this.resize=()=>{
        const w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        this.scale.resize(w,h);
        this.k=Math.min(w,h)/size*1.12;
        this.ring.setPosition(w/2,h/2).setScale(this.k);
        this.frames=2;
        if(!this.game.loop.running)this.game.loop.wake();
      };
      this.resize();
      const observer=new ResizeObserver(this.resize);
      observer.observe(host);
      this.events.once('shutdown',()=>observer.disconnect());
    }
    update(_,dt){
      if(!this.ring)return;
      if(!paused)this.clock+=Math.min(dt,60)/1000;
      const angle=this.clock*.055;
      this.ring.rotation=angle;
      this.dots.forEach((dot,i)=>{
        const [x,y]=this.orbits[i](i*2.4+this.clock*(.13+.03*(i%5)));
        dot.setPosition(this.ring.x+this.k*(x*Math.cos(angle)-y*Math.sin(angle)),this.ring.y+this.k*(x*Math.sin(angle)+y*Math.cos(angle)));
      });
      if(paused&&--this.frames<=0)this.game.loop.sleep();
    }
  }
  const game=new Phaser.Game({type:Phaser.CANVAS,parent:host,width:host.clientWidth,height:host.clientHeight,
    transparent:true,banner:false,autoFocus:false,audio:{noAudio:true},input:false,scene:Orbit,fps:{limit:30}});
  return {pause(value){paused=value;game.loop.wake();},destroy(){game.destroy(true);game.loop.wake();}};
}
