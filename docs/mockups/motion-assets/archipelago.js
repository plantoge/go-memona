// Phaser owns the scenery, the flight paths and the camera. Each island's hit
// target is a native button so the same scene works with a keyboard or touch.
function createArchipelago(host, artworks, ready) {
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  const clip = Phaser.Math.Clamp;
  const { sin, cos, PI, min, max } = Math;

  function positions(width, height, count, reserved) {
    if (!count) return [];
    const portrait = width < 615 && height > width * 1.12;
    const columns = min(count, portrait ? 2 : (count === 4 && height > width * .73 ? 2 : 3));
    const rows = Math.ceil(count / columns);
    const top = (height <= 550 ? 68 : 82) + reserved.top;
    const space = max(120, height - top - (height <= 550 ? 70 : 90) - reserved.bottom);
    const rowHeight = space / rows;
    const cell = min(width / columns, height * .76, 590);
    const base = min(cell * .94, rowHeight * 1.05, 345);
    const offsets = portrait ? [-.07,.06,.035,-.045,-.055,.055] : [.03,-.065,.07,-.01,.045,-.055];
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / columns), col = i % columns;
      const n = min(columns, count - row * columns);
      const spread = min(width / n, cell * 1.12);
      const size = base * (i === 1 || count === 1 ? 1 : [.9,1,.86,.94,.86,.92][i]);
      const widthOfButton = min(spread - 10, max(172, size * 1.09));
      const dx = n === 1 ? 0 : (row % 2 ? 1 : -1) * spread * .032;
      const margin = widthOfButton/2 + 5;
      const x = clip(width/2 + (col - (n-1)/2) * spread + dx, margin, width - margin);
      const offset = count === 1 ? 0 : offsets[i] * min(1, rowHeight/210);
      const y = top + (row + .48 + offset) * rowHeight;
      return {x, y, size, width:widthOfButton, height:min(rowHeight*.85,max(size*.87,60)), row, col};
    });
  }

  // A slightly bowed trail, sampled both by the dashed paths and their travelers.
  function flight(a, b, t) {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    const arc = sin(t * PI) * min(78, length * .19);
    return { x: a.x + dx*t - dy/length*arc, y: a.y + dy*t + dx/length*arc };
  }

  class Islands extends Phaser.Scene {
    create() {
      this.clock = 0;
      this.hovering = -1;
      this.paused = false;
      this.pointer = {x: 0, y: 0};
      this.nodes = [];
      this.paths = [];
      this.wind = [];
      this.motes = [];
      this.ratio = 1;
      this.atlas = this.add.container();
      this.far = this.add.container().setDepth(-1);
      this.near = this.add.container().setDepth(2);
      artworks.forEach((image,i) => this.textures.addCanvas('isle'+i, image));
      for (const key of ['cloud', 'rotor', 'spark']) this.textures.addCanvas(key, Landscape[key]());
      this.sky = this.add.image(0,0,'__WHITE').setOrigin(0).setDepth(-2);
      this.foreground = this.add.image(0,0,'__WHITE').setOrigin(0).setDepth(3);
      this.page = [];
      this.width = 0;
      this.height = 0;
      ready(this);
    }

    layer(image, name, texture) {
      image.setTexture('__WHITE');
      if (this.textures.exists(name)) this.textures.remove(name);
      this.textures.addCanvas(name,texture);
      image.setTexture(name).setDisplaySize(this.width,this.height);
    }

    resize() {
      if (!host.clientWidth || !host.clientHeight) return;
      this.width = host.clientWidth;
      this.height = host.clientHeight;
      const w = this.width, h = this.height;
      this.ratio = min(pixelRatio, max(1, Math.sqrt(2600000/(w*h))));
      this.scale.resize(Math.round(w*this.ratio), Math.round(h*this.ratio));
      this.cameras.main.setZoom(this.ratio).centerOn(w/2,h/2);
      const narrow = w < 615 && h > w*1.12;
      this.layer(this.sky, 'sky', Landscape.sky(w,h,narrow?w*.48:w*.653,h*.215));
      this.layer(this.foreground, 'fore', Landscape.foreground(w,h));
      this.far.removeAll(true);
      this.near.removeAll(true);
      this.wind = [];
      this.motes = [];
      for (let i=0; i<18; i++) {
        const distance = i / 18;
        const x = (i * .618 + .19)%1 * w, y = (.15 + distance * .59) * h;
        const size = max(135,w*(.18 + (i%4)*.041));
        const sprite = this.add.image(x,y,'cloud').setDisplaySize(size, size*.27).setAlpha(.3+distance*.52);
        this.far.add(sprite);
        this.wind.push({x,y,sprite});
      }
      for (let i=0; i<55; i++) {
        const x = ((i* .2431 + .11)%1)*w, y = ((i*.382+.25)%1)*h;
        const star = this.add.image(x,y,'spark').setScale(.18+(i%5)*.11);
        (i%3===0 ? this.near : this.far).add(star);
        this.motes.push({x,y,star});
      }
      this.drawMap(true);
    }

    drawMap(enter) {
      this.atlas.removeAll(true);
      this.tweens.killAll();
      this.cameras.main.setZoom(this.ratio).centerOn(this.width/2,this.height/2);
      this.hovering = -1;
      this.paths = [];
      const points = positions(this.width,this.height,this.page.length,this.reserved);
      const trails = this.add.graphics();
      this.atlas.add(trails);
      for (let i=1; i<points.length; i++) {
        const b = points[i];
        // At the next row, start a vertical path instead of crossing the others.
        const from = b.col ? points[i-1] : points.find(p => p.row === b.row-1 && !p.col);
        const traveler = this.add.image(0,0,'spark').setScale(.8);
        this.atlas.add(traveler);
        this.paths.push({from, b, traveler});
        const steps = Math.ceil(Math.hypot(b.x-from.x,b.y-from.y)/10);
        for(let j=1; j<steps; j++) {
          const p = flight(from,b,j/steps);
          trails.fillStyle(0x653856,.45).fillCircle(p.x,p.y,2.15);
          trails.fillStyle(0xfff3c5,.9).fillCircle(p.x,p.y,1.35);
        }
      }
      this.nodes = this.page.map(({note, button},i) => {
        const {x,y,size,width}=points[i];
        const group=this.add.container(x,y);
        this.atlas.add(group);
        const image=this.add.image(0,0,'isle'+note.type).setDisplaySize(size,size);
        group.add(image);
        let rotor;
        if (note.type===0) {
          rotor = this.add.image(-13/320*size,-67/320*size,'rotor').setDisplaySize(size*.48,size*.48);
          group.add(rotor);
        }
        const drops=[];
        if (note.type===1 || note.type===3) {
          for(let j=0;j<5;j++) {
            const drop = this.add.ellipse(0,0,1.5,5,0xe6ffff,.85);
            group.add(drop); drops.push(drop);
          }
        }
        button.style.width = `${width}px`;
        button.style.height = `${points[i].height}px`;
        const node = {x,y,size,group,button,rotor,drops, lift:0, reveal:1};
        if (enter && !this.paused) {
          node.reveal=0;
          this.tweens.add({targets:node, reveal:1, duration:580, delay:i*52, ease:'Back.Out'});
        }
        return node;
      });
      this.paint();
      this.wake();
    }

    display(page, reserved, animate) {
      this.page=page;
      this.reserved=reserved;
      if (host.clientWidth!==this.width || host.clientHeight!==this.height) this.resize();
      else this.drawMap(animate);
    }

    setPaused(value) {
      this.paused = value;
      if (value) {
        this.tweens.killAll();
        this.nodes.forEach(n=>{ n.reveal=1; n.lift=0; });
        this.cameras.main.setZoom(this.ratio).centerOn(this.width/2,this.height/2);
      }
      this.wake();
    }

    wake() {
      this.settle=2;
      if (host.clientWidth && this.game.loop.started && !this.game.loop.running) this.game.loop.wake();
    }

    focus(i) {
      if (this.paused) return;
      const camera = this.cameras.main, node = this.nodes[i];
      this.tweens.killTweensOf(camera);
      const offsetX=node ? (node.x-this.width/2)*.16 : 0;
      const offsetY=node ? (node.y-this.height/2)*.16 : 0;
      this.tweens.add({targets:camera, zoom:this.ratio*(node?1.16:1),
        scrollX:(this.width-camera.width)/2+offsetX, scrollY:(this.height-camera.height)/2+offsetY,
        duration:440, ease:'Cubic.Out'});
    }

    paint() {
      const t=this.clock, cam=this.cameras.main, zoom=cam.zoom/this.ratio;
      this.wind.forEach(({x,y,sprite},i)=>{
        sprite.setPosition(x+sin(t*.087+i)*44-this.pointer.x*7,y+cos(t*.2+i)*4-this.pointer.y*4);
      });
      this.paths.forEach(({from,b,traveler},i)=>{
        const p=flight(from,b,(t*.14+i*.27)%1);
        traveler.setPosition(p.x,p.y);
      });
      this.motes.forEach(({x,y,star},i)=>{
        star.setPosition(x+sin(t*.62+i)*13,y+sin(t*.47+i*3)*13).setAlpha(.55+.42*sin(t*1.23+i));
      });
      this.nodes.forEach((n,i)=>{
        const {x,y,group,size,button,rotor,drops,reveal,lift}=n;
        group.setPosition(x, y + sin(.99*t + i*1.8)*min(6,size*.03)-lift*7+(1-reveal)*18);
        group.setScale(.82+reveal*.18+lift*.048).setAlpha(clip(reveal,0,1));
        if (rotor) rotor.rotation=t*.67;
        drops.forEach((drop,j)=>{
          const phase=(t*.88+j*.21)%1;
          drop.setPosition(size*(-.106+.02*j),size*(.118+phase*.235)).setAlpha(.85*(1-phase));
        });
        const left=(x-cam.scrollX-cam.width/2)*zoom+this.width/2;
        const top=(group.y-cam.scrollY-cam.height/2)*zoom+this.height/2;
        button.style.transform=`translate3d(${left}px,${top}px,0)`;
      });
    }

    update(_, delta) {
      if (!this.paused) {
        this.clock+=min(delta,50)/1000;
        this.nodes.forEach((node,i)=>{ node.lift+=((i===this.hovering?1:0)-node.lift)*min(1,delta/90); });
      }
      this.paint();
      if(this.paused && --this.settle<=0) this.game.loop.sleep();
    }
  }
  return new Phaser.Game({
    parent:host, type:Phaser.CANVAS, width:host.clientWidth, height:host.clientHeight,
    backgroundColor:'#161539', banner:false, autoFocus:false, audio:{noAudio:true},
    input:false, scene:Islands, fps:{target:60,limit:40}
  });
}
