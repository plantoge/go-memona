// Original artwork for Memona. Paint the scenery once, then let Phaser move its layers.
const Landscape = (() => {
  function painter(w, h, scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const c = canvas.getContext('2d');
    c.scale(scale, scale);
    c.lineJoin = c.lineCap = 'round';
    let seed = 73;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function gradient(y, bottom, ...colors) {
      const g = c.createLinearGradient(0, y, 0, bottom);
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
      return g;
    }
    function path(d, color, edge, weight = 1) {
      const shape = new Path2D(d);
      if (color) { c.fillStyle = color; c.fill(shape); }
      if (edge) { c.lineWidth = weight; c.strokeStyle = edge; c.stroke(shape); }
    }
    function oval(x, y, rx, ry, fill) {
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
    }
    function light(x, y, size, color) {
      const aura = c.createRadialGradient(x, y, 0, x, y, size);
      aura.addColorStop(0, color); aura.addColorStop(1, color.slice(0, 7) + '00');
      oval(x, y, size, size, aura);
    }
    function star(x, y, r, color) {
      c.save(); c.translate(x, y); c.scale(r, r);
      path('M0 -1.4 Q.08 -.08 1 0 Q.08 .1 0 1.4 Q-.08 .08 -1 0 Q-.08 -.1 0 -1.4', color);
      c.restore();
    }
    return { canvas, c, random, gradient, path, oval, light, star };
  }

  function sky(w, h, moonX, moonY) {
    const { canvas, c, random, gradient, path, oval, light, star } = painter(w, h);
    c.fillStyle = gradient(0, h, '#131434', '#302863', '#6856a0', '#d685ac', '#ffb396', '#b56e9c', '#594582', '#25254d');
    c.fillRect(0, 0, w, h);
    light(w * .05, h * .41, w * .53, '#4759d395');
    light(w * .92, h * .38, w * .55, '#8628885e');
    light(moonX, h * .57, h * .52, '#ffddb495');
    for (let i = 0; i < w * h / 1450; i++) {
      const x = random() * w, y = (.06 + random() * .48) * h;
      const radius = random() ** 3 * 1.35 + .3;
      c.globalAlpha = (.18 + random() * .8) * Math.min(1, (h * .54 - y) / (.17 * h));
      if (i % 11) oval(x, y, radius, radius, '#fff6dd');
      else star(x, y, radius + 1.2, '#fff3c5');
    }
    c.globalAlpha = 1;
    const r = Math.min(w * .062, h * .069);
    light(moonX, moonY, r * 4.7, '#f9ac8d70');
    light(moonX, moonY, r * 1.8, '#ffce75b0');
    oval(moonX, moonY, r, r, gradient(moonY - r, moonY + r, '#ffffef', '#fff6c6', '#ffd196'));
    for (let i = 0; i < 16; i++) {
      const a = random() * 6.28, d = random() * r * .8, size = random() * r * .12;
      oval(moonX + Math.cos(a) * d, moonY + Math.sin(a) * d, size, size, '#ffbe901e');
    }
    // Thin, broken streaks above the cloud sea.
    for (let i = 0; i < 90; i++) {
      const x = random() * w, y = (.24 + random() * .52) * h;
      oval(x, y, random() * w * .11, random() * h * .0035, '#ffe3cf2c');
    }
    for (let i = 0; i < 4; i++) {
      const low = (.62 + i * .095) * h;
      let ridge = `M0 ${h}`;
      for (let x = 0; x <= w + 28; x += 14) {
        const y = low - (.03 + random() * .047 + Math.cos(x / w * 14 + i * 3) * .047 + Math.abs(x / w - .5) * .24) * h;
        ridge += ` L${x} ${y}`;
      }
      path(ridge + ` V${h}Z`, gradient(low - .18 * h, low + h * .064, ['#8c5a9b82','#724c98cd','#514681','#343566'][i], ['#ef9a9b','#c57ba5','#84609c','#3b325e'][i]));
    }
    return canvas;
  }

  function cloud() {
    const { canvas, random, gradient, oval } = painter(520, 140);
    const puffs = [[58,12],[105,25],[140,35],[190,56],[266,83],[339,51],[388,35],[432,21],[465,10]];
    for (const [x,r] of puffs) {
      const y = 100 - r * .08;
      oval(x, y, r * 1.4, r, gradient(y - r, y + 10, '#fff6d6', '#ffcbb1', '#fd9ba0', '#e786ac00'));
    }
    for (let i = 0; i < 40; i++) oval(random()*375+76, 101+random()*27, 14+random()*57, random()*2, '#ffe4ce4b');
    return canvas;
  }

  function foreground(w,h) {
    const { canvas, c, random, gradient, path, oval } = painter(w,h);
    c.fillStyle = gradient(h * .72, h, '#241e4b00', '#231c47b3', '#121330');
    c.fillRect(0,h*.72,w,h*.28);
    for (let side = 0; side < 2; side++) {
      c.save(); c.translate(side * w, h); if (side) c.scale(-1,1);
      for (let i = 0; i < 52; i++) {
        const x = Math.pow(random(), 1.8) * w * .48, height = h * (1 - x / w * 1.9) * (.06 + random() * .25);
        c.save(); c.translate(x, 0); c.scale(height*.42, height);
        const shade = i < 24 ? '#333361' : '#1c2147';
        path('M0 -1 L.18 -.69 .09 -.72 .3 -.49 .16 -.53 .42 -.28 .22 -.35 .56 0H-.5L-.24 -.36 -.4 -.29 -.16 -.56 -.27 -.5 -.09 -.73 -.17 -.69Z', shade);
        c.restore();
      }
      const size = Math.min(w*.76, h);
      for (let i = 0; i < 34; i++) {
        const x = random()**2 * w*.45, y = random()*size*.05;
        const r = size*(.08+random()*.17)*(1-1.85*x/w);
        c.save(); c.translate(x, y); c.rotate(random()*1.7 - .58); c.scale(r,r);
        path('M0 0 Q-.24 -.64 .14 -1 Q.27 -.49 0 0', gradient(-1,0,i%2?'#325272':'#34335e','#101531'));
        c.restore();
      }
      for (let i = 0; i < 78; i++) {
        const x = random()**1.6 * w*.4;
        const y = random()*size*.2*(1-x/w*2.35);
        const r = 1.1 + random()*2;
        oval(x, -y, r, r, i%2?'#988dd5':'#66b3ba');
      }
      c.restore();
    }
    return canvas;
  }

  function island(type) {
    const { canvas, c, random, gradient, path, oval, light, star } = painter(320, 320, 2);
    const ink = '#35264a', gold = '#ffe99e';
    const moss = ['#faab5b','#78deb1','#8ae1ca','#8cdda4','#edacb1','#9ce4e5'][type];
    const shade = ['#aa4e53','#398d89','#348899','#33736e','#994a87','#5964a4'][type];
    function tree(x, y, h, fill = '#244862') {
      c.save(); c.translate(x,y); c.scale(h/100,h/100);
      path('M-3 0V-22L-27-15 -12-41 -21-37 -10-58 -15-55 0-100 15-55 10-58 21-37 12-41 27-15 3-22V0Z', fill);
      path('M0-100 0-27 -27-15 -12-41 -21-37 -10-58 -15-55Z','#ffffff1c');
      path('M0-100 -15-55 -7-60Z', '#ffdaa540');
      c.restore();
    }
    function bush(x,y,r,top,bottom) {
      const g = gradient(y-r, y+r*.55, top, bottom);
      oval(x, y, r*1.25, r*.69, g);
      for (let i=0;i<13;i++) {
        const a = Math.PI + Math.PI*i/12, s = r*(.18+random()*.34);
        oval(x+Math.cos(a)*r,y+Math.sin(a)*r*.63,s,s,g);
      }
      for(let i=0;i<14;i++) oval(x+(random()-.5)*r*1.8,y-r*(random()*.72),r*.09,r*.045,'#fff5cd4a');
    }
    // Floating basalt, alternating lit facets and trailing roots.
    const rock = 'M27 174L289 170 279 199 260 212 246 236 225 239 213 263 183 269 161 294 140 279 122 282 101 251 83 244 69 220 48 217Z';
    path(rock, gradient(184,293,'#6a4a70','#392e63','#252247'), ink,3);
    c.save(); c.clip(new Path2D(rock));
    for(let i=0;i<32;i++) {
      const x=22+random()*265, y=188+random()*71, step=10+random()*40;
      path(`M${x} ${y}l${step} -12 -${step*.65+(x-160)*.26} ${35+random()*50}Z`, ['#1515384a','#e68d9736','#1e1a485e','#494c8785'][i%4]);
    }
    c.restore();
    path('M31 181L51 211 69 218 63 199 100 230 119 236 102 250 123 281 139 276 120 242 113 211Z','#b36c834d');
    path('M220 202L211 257 234 226 258 208 268 190Z','#18193773');
    for (let i = 0; i<12; i++) {
      const x=37+random()*244, y=213+random()*65;
      if(Math.abs(x-160)>269-y || y>255) path(`M${x} ${y}l5 -4 3 5 -5 9Z`,'#423a69');
    }
    oval(159,177,134,37,shade);
    oval(159,168,133,35,gradient(132,202,'#fff1ba',moss,shade));
    for(let i=0;i<22;i++) {
      const x = 34+i*12, y=187+20*Math.sin(i*.15);
      const len=7+random()*48;
      path(`M${x} ${y-6}q-7 9 -3 ${len}`,null,'#21415c',2);
      for(let j=6;j<len;j+=5) oval(x-5+(j%2?2:-2),y+j-5,2.6,4.7,j%2?shade:'#287074');
      bush(x,y-6,8+random()*10,shade,'#213553');
    }
    for(let i=0;i<12;i++) {
      const x=54+random()*212, y=161+random()*13;
      tree(x,y,random()*52+32,i%2?'#3b6875':'#514471');
    }
    for (let i=0;i<6;i++) bush(65+i*38,166,17+random()*11,moss,shade);
    oval(160,172,74,14,'#2a284c64');
    if (type === 0) {
      // A little mill, with a separate rotor sprite at (147, 93).
      path('M111 173L126 80H169L183 173Q147 183 111 173',gradient(80,177,'#ffb269','#fff1bd','#f2aa66'),ink,3);
      path('M147 85L168 81 181 173 158 177Z','#b45a51aa');
      path('M115 83L138 57 148 46 178 83Z','#bb4753',ink,3);
      path('M117 81L148 46 140 81Z','#ff8765');
      path('M149 47V25L178 31 163 35 171 39 149 37', '#ffe3aa',ink,2);
      path('M131 177V158A11 11 0 0 1 153 158V177Z',ink);
      path('M110 136H183M115 137V126H179V136M126 126V136M141 126V136M159 126V136M172 126V136',null,ink,3);
      path('M138 105H146V118H138ZM163 150H171V161H163Z',gold,ink,2);
      tree(212,176,90,'#39586b'); tree(238,177,57); tree(81,177,73,'#81475f');
      path('M64 185L109 181M76 178V191M92 177V189M213 182L255 175M227 174V185M244 169V182',null,'#643d4d',3);
    } else if(type===1) {
      // A flowering tree and a stream.
      path('M95 180Q143 166 134 129L94 91 67 91 98 82 137 111 150 65 168 45 165 96 191 77 236 71 203 86 174 120Q157 153 191 174L157 169 140 183 139 172Z',gradient(58,180,'#7e4262','#472948','#5a3756'),ink,3);
      path('M122 172Q153 151 146 119M153 165Q144 129 186 95M137 123L102 92',null,'#bd6b66',3);
      for(const [x,y,r] of [[109,87,39],[172,79,51],[232,87,31],[65,100,25],[96,68,27],[206,57,31],[156,54,40],[147,84,24],[90,110,19]]) {
        bush(x,y,r,'#ffd2b8','#9e386c');
        bush(x-4,y-r*.32,r*.82,'#ffe3be','#ef6992');
      }
      for(let i=0;i<52;i++) {
        const x=57+random()*191, y=76+random()*87;
        if(x<134||x>174) oval(x,y,2.4,1.45,i%2?'#ff99ac':'#ffe4c2');
      }
      for (const x of [88,205,241]) {
        path(`M${x} 174v-36`,null,ink,3);
        light(x,147,26,'#ffb62cd6'); oval(x,148,6,9,gold);
        path(`M${x-7} 141h14l-7 -4Z`,ink);
      }
    } else if(type===2) {
      // Observatory with a brass telescope and a ring of warm windows.
      path('M105 170V106H210V170Q162 188 105 170',gradient(110,174,'#9b6890','#ecc599','#a26179'),ink,3);
      path('M94 111A64 64 0 0 1 222 111Z',gradient(45,110,'#a7f1f1','#558cbb','#344880'),ink,3);
      path('M159 47Q120 56 119 110M159 47Q194 52 198 110M158 48V110M94 110H220M158 48V33',null,'#302d52',4);
      path('M91 111H225L221 119H94Z','#efb669',ink,2);
      path('M179 80L224 33 243 58 191 93Z',gradient(34,88,'#ffca76','#a0574d'),ink,3);
      path('M216 37L227 26 250 54 238 66ZM183 66L200 87 191 94 175 74Z','#f6c678',ink,3);
      oval(158,35,5,5,gold);
      for(let x=112;x<=200;x+=21) path(`M${x} 153v-17a5 5 0 0 1 10 0v17Z`,gold,ink,3);
      path('M99 160Q156 173 217 160M103 167Q167 182 212 167',null,ink,3);
      tree(228,179,76); tree(85,179,64); tree(68,179,45);
    } else if (type===3) {
      path('M44 150L110 45 148 96 187 25 273 163Z',gradient(22,152,'#ef9f99','#887aa5','#53527c'),ink,2);
      path('M187 25L170 85 184 77 159 153 251 161Z','#554d7b');
      path('M83 90L110 45 137 83 113 75 108 87 104 77ZM152 91L187 25 226 87 199 70 194 86 183 62 171 83 167 70Z','#ffe3ca');
      for(let i=0;i<9;i++) tree(56+i*26,179,54+random()*47,i%2?'#274961':'#3c666f');
      path('M97 173V137L131 108H183L217 141V173Z','#784757',ink,3);
      path('M97 173V137L134 103 167 136V176Z','#bc6d53',ink,3);
      path('M83 145L131 91H187L231 141H166L131 106 93 149Z','#423253',ink,3);
      path('M85 144L131 94H185L199 111H147L131 103Z','#d25a54');
      path('M180 103V83H193V115Z','#794152',ink,2);
      for(const x of [105,144,177,199]) path(`M${x} 158v-14h10v14Z`,gold,ink,2);
      path('M122 175v-35h15v35Z',ink); light(157,150,43,'#ffae464d');
      tree(66,186,89); tree(255,176,83); tree(237,186,62,'#23535b');
    } else if(type===4) {
      // Pages of an open book on a plinth of bound volumes.
      tree(86,177,83,'#694374'); tree(237,173,100,'#693468');
      path('M88 140H222L235 164 215 178H92L73 164Z','#a14262',ink,3);
      path('M80 155H217V169H80ZM107 139H230V151H107Z','#f4bc77',ink,3);
      path('M62 78Q110 58 157 96Q209 54 257 80L239 148Q192 134 158 156Q116 135 83 149Z','#c88559',ink,4);
      path('M68 66Q116 57 157 95V149Q130 123 88 136Z',gradient(65,146,'#fff6c9','#f7aa6b'),ink,2);
      path('M157 95Q188 59 249 65L228 136Q192 124 157 149Z',gradient(65,146,'#fff8c4','#ffca88'),ink,2);
      for(let y=81;y<120;y+=9) path(`M92 ${y}q31 -3 55 17M170 ${y+16}q24 -20 56 -18`,null,'#af6560ab',2);
      path('M199 131L198 177 206 170 215 179 216 130Z','#28a391',ink,2);
      light(156,70,71,'#ffdd6577');
      for(let i=0;i<15;i++) star(97+random()*117,random()*55+23,1+random()*5,gold);
    } else {
      // Luminous mineral garden.
      for (const [x,y,r,bright,dark] of [[97,86,-28,'#b0f5ff','#3ea0cc'],[192,75,24,'#fac8ff','#9d4bca'],[155,31,3,'#fff1ff','#8e63ea'],[134,121,-10,'#bffaff','#56badd'],[209,119,30,'#ffbcff','#d45ee2']]) {
        c.save(); c.translate(x,174); c.rotate(r/100); const s=(174-y)/115; c.scale(s,s);
        path('M-20 0L-25-81 0-115 25-78 19 0Z',gradient(-114,0,bright,dark,'#493d8f'),ink,2.4);
        path('M-25-81L0-115 -5-71Z',bright); path('M-5-71L25-78 19 0 -2 0Z','#493cb477');
        path('M-25-81L-5-71 25-78M-5-71L-2 0',null,bright,1.7);
        c.restore();
      }
      light(149,116,89,'#fa6df272'); star(185,66,13,gold); star(118,110,8,'#fff8cc');
      path('M87 97C-3 189 286 121 239 76',null,'#ffdc94',2);
    }
    for (const [x,y,r] of [[48,178,18],[68,188,16],[270,174,17],[247,187,19],[228,192,13],[102,193,10]]) bush(x,y,r,moss,shade);
    if (type === 1 || type === 3) {
      path('M147 175Q108 179 120 187Q152 192 122 198L121 279 127 258 130 284 136 296 142 269 149 286 154 255 157 263 158 198Q162 188 139 186Q119 180 147 175Z',gradient(175,294,'#ddffe5','#5ee9e2','#66aee6','#c2c5ff00'));
      path('M122 197Q137 194 158 198M127 201v34M138 208v47M153 202v21',null,'#defff5',2);
    }
    for(let i=0;i<75;i++) {
      const x=44+random()*227, y=175+Math.sin((x-44)/227*3.14)*18+random()*10;
      if (x<119 || x>163) oval(x,y,random()*2+1,1.8,i%3?gold:'#ff94ab');
    }
    for(const x of [47, 84, 184, 234, 269]) light(x, 185+random()*15, 11,'#ffd76b99');
    return canvas;
  }

  function rotor() {
    const {canvas,c,path,oval}=painter(154,154,2);
    c.translate(77,77); c.rotate(.46);
    for(let i=0;i<4;i++) {
      path('M0 0V-70L-14-70 -9-28H0','#fff1c4','#5b324b',3);
      path('M-12-58H0M-11-47H0M-9-38H0',null,'#c67b58',2);
      c.rotate(Math.PI/2);
    }
    oval(0,0,9,9,'#58344a'); oval(0,0,5,5,'#ffe597');
    return canvas;
  }

  function spark() {
    const {canvas,light,star}=painter(46,46);
    light(23,23,23,'#ffbe59dd'); star(23,23,8,'#fffac4');
    return canvas;
  }
  return {sky, cloud, foreground, island, rotor, spark};
})();
