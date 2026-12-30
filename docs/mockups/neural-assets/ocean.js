// Small illustrated textures, painted once and animated independently by Phaser.
const Ocean = (() => {
  const {min,max,PI,sin,cos} = Math;
  function paint(w,h,scale=1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
    const c = canvas.getContext('2d');
    c.scale(scale,scale);
    c.lineJoin = c.lineCap = 'round';
    let seed = 422;
    function rand() {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      return seed/4294967296;
    }
    function grad(y,bottom,...colors) {
      const g = c.createLinearGradient(0,y,0,bottom);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    function oval(x,y,rx,ry,fill,rotation=0) {
      c.beginPath(); c.ellipse(x,y,rx,ry,rotation,0,PI*2);
      c.fillStyle=fill; c.fill();
    }
    function path(d,fill,edge,weight=1) {
      const p = new Path2D(d);
      if (fill) { c.fillStyle=fill; c.fill(p); }
      if (edge) { c.strokeStyle=edge; c.lineWidth=weight; c.stroke(p); }
    }
    function glow(x,y,r,tone,opacity=1) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,tone);g.addColorStop(.28,tone+'8a');g.addColorStop(1,tone+'00');
      c.save();c.globalAlpha*=opacity;oval(x,y,r,r,g);c.restore();
    }
    function star(x,y,r,tone) {
      c.save();c.translate(x,y);c.scale(r,r);
      path('M0-1.35Q.1-.1 1 0Q.1.1 0 1.35Q-.1.1-1 0Q-.1-.1 0-1.35',tone);
      c.restore();
    }
    return {canvas,c,rand,grad,oval,path,glow,star};
  }

  function sea(w,h) {
    const {canvas,c,rand,grad,oval,path,glow,star}=paint(w,h);
    c.fillStyle=grad(0,h,'#12648a','#176b99','#20598d','#203a78','#21295f','#211b4e','#141735');
    c.fillRect(0,0,w,h);
    glow(.47*w,-h*.13,max(w*.47,h*.65),'#5df6ec',.69);
    glow(w*.74,h*.77,w*.47,'#934cc8',.23);
    glow(w*.13,h*.67,w*.4,'#183461',.67);
    // Light shafts leave gaps of blue water between the ripples overhead.
    for (let i=0;i<31;i++) {
      const x=(.07+rand()*.86)*w, width=(.004+rand()**3*.095)*w;
      const low=h*(.36+rand()*.57), offset=(x-w*.56)*.74-h*.11;
      path(`M${x} -4h${width}L${x+offset+width*1.95} ${low}h${-width*1.95}Z`,grad(0,low,i%4?'#92faff16':'#d2fff731','#79ffff08','#8edfff00'));
    }
    for (let i=0;i<w*.34;i++) {
      const x=rand()*w, y=rand()**2*.148*h, r=(.018+rand()*.08)*w;
      const length=r*(1-y/h/.18);
      oval(x,y,length,max(.7,length*.042),i%3?'#b2ffff25':'#bffbff58',rand()*.1-.05);
    }
    c.fillStyle=grad(0,h*.23,'#091735ae','#12265432','#11245500');c.fillRect(0,0,w,h*.23);
    for (let i=0;i<3;i++) {
      const low=h*(.68+.103*i);
      let ridge=`M0 ${h}`;
      for (let x=0;x<w+18;x+=16) {
        const y=low+h*(cos(x/w*12+i)*.04+rand()*.024-.23*Math.abs(.5-x/w)**1.12);
        ridge+=`L${x} ${y}`;
        if (rand()>.26) {
          const height=h*(.035+rand()*.135)*(.42+Math.abs(.5-x/w)*1.7);
          c.save();c.translate(x,y+3);c.scale(height*.55,height);
          path('M-.45 .1 Q-.6-.38-.3-.39Q-.43-.91-.09-.89Q.19-1.1 .16-.59Q.48-.6 .37-.28Q.6-.16 .36 .1Z',['#29528a85','#313975a0','#2c2860'][i]);
          c.restore();
        }
      }
      path(ridge+`V${h}Z`,grad(low-.09*h,h,['#26528b83','#313974c7','#2a285d'][i],'#15173f'));
    }
    for (let i=0;i<w*h/1130;i++) {
      const x=rand()*w,y=rand()*h, r=rand()**3*1.55+.25;
      c.globalAlpha=.18+rand()*.56;
      if (i%21===0) {glow(x,y,r*8,'#7cffff',.5);star(x,y,r*2.4,'#d9ffff');}
      else oval(x,y,r,r,i%3?'#b5fcff':'#cbb4ff');
    }
    c.globalAlpha=1;
    // Distant shoals, deliberately softer than the foreground swimmers.
    for (const [x,y,count] of [[.08,.32,8],[.88,.27,6],[.44,.77,7],[.6,.18,3]]) {
      for(let i=0;i<count;i++) {
        const s=(.5+rand()*.74)*min(1,w/700);
        c.save();c.translate((x+rand()*.135-.082)*w,(y+rand()*.118-.06)*h);c.scale((x>.5?-1:1)*s,s);
        path('M-9 0Q-.5-8 10 0Q2 7-9 1L-14 5Q-12 0-14-5Z','#071c4e70');c.restore();
      }
    }
    return canvas;
  }

  function reef(w,h) {
    const {canvas,c,rand,grad,oval,path,glow}=paint(w,h);
    c.fillStyle=grad(h*.74,h,'#160d4600','#22154766','#0d1034');c.fillRect(0,h*.74,w,h*.26);
    const size=min(h,w*.74);
    function kelp(x,y,r,color) {
      c.save();c.translate(x,y);c.rotate(rand()*.8-.28);c.scale(r,r);
      path('M0 .03C-.23-.35 .16-.57-.13-1C.3-.68-.13-.34 .08 .02Z',grad(-1,0,color,'#101537'));
      path('M.015 0Q-.02-.25 .03-.52',null,'#afc4ff24',.009);c.restore();
    }
    function coral(x,y,r,angle,depth,light,shade) {
      c.save();c.translate(x,y);c.rotate(angle);
      const bend=(rand()-.5)*r*.55;
      path(`M0 0Q${bend} ${-r*.5} 0 ${-r}`,null,depth?shade:light,r*.25+2);
      path(`M0 0Q${bend-r*.09} ${-r*.5} 0 ${-r}`,null,light,r*.09+1);
      if (depth) {
        coral(0,-r,r*(.55+rand()*.38),rand()*.69-.345,depth-1,light,shade);
        coral(bend*.4,-r*.65,r*(.55+rand()*.26),(rand()>.5?-1:1)*(.54+rand()*.42),depth-1,light,shade);
      } else {
        glow(0,-r,10,light,.6);oval(0,-r,1.7,1.7,'#ffefc0');
      }
      c.restore();
    }
    for (const side of [0,1]) {
      c.save();c.translate(w*side,h);c.scale(side?-1:1,1);
      for(let i=0;i<50;i++) {
        const x=rand()**2*w*.48;
        kelp(x,7,(rand()*.38+.065)*size*(1.13-x/w*2),['#315996','#614a9c','#1a8b99'][i%3]);
      }
      for(const [x,r] of [[.054,.095],[.146,.058],[.307,.034]]) {
        coral(x*w,-size*.037,size*r,.32-rand()*.28,4,side?'#ff94bd':'#7df1ec',side?'#bd4d99':'#2b90af');
      }
      for(let i=0;i<26;i++) {
        const x=rand()**1.7*w*.51,r=(.025+rand()*.1)*size*(1-x/w*1.58);
        oval(x,8,r*1.55,r,grad(-r,0,'#443675','#161940','#0e1232'));
        for(let j=0;j<8;j++) oval(x+(rand()-.5)*r*2,-rand()*r*.7,rand()*2,rand()*1.8,'#9e7fe35c');
      }
      for(let i=0;i<36;i++) {
        const x=rand()**2*w*.38;
        kelp(x,10,(rand()*.25+.058)*size*(1-x/w*2.24),i%2?'#0b2650':'#211947');
      }
      for (let i=0;i<100;i++) {
        const x=rand()**1.45*w*.47,y=-(rand()**1.5)*.16*size*(1-x/w*1.8),r=rand()**2*3+1;
        const tone=['#d1a7ff','#94fcff','#f9accd','#56d9eb'][i%4];
        glow(x,y,r*4,tone,.39);oval(x,y,r,r*.83,tone);
      }
      c.restore();
    }
    return canvas;
  }

  function jelly(smiling=false) {
    const {canvas,c,oval,grad,glow,star,path,rand}=paint(300,225,2);
    glow(150,111,115,'#b490ff',.83);
    // Scalloped bell, translucent ribs, and two rows of illuminated ruffles.
    oval(150,146,114,39,grad(107,185,'#725dd3','#562677','#b859bc'));
    for (let i=0;i<9;i++) {
      const x=43+i*26.5,y=138+sin(i/8*PI)*27;
      oval(x,y,19,21,grad(y-10,y+22,'#722e9d','#c96ddc','#ffccf4'));
      glow(x,y+16,14,'#ffa3fa',.67);
    }
    const bell='M25 139C31 59 82 19 150 19C218 19 269 59 275 139C280 171 241 182 221 160C208 184 178 191 150 169C122 191 92 184 79 160C59 182 20 171 25 139Z';
    path(bell,grad(17,185,'#d6ffff','#6fe6f5','#69abed','#9280ef','#d69dfc'),'#ceffff',3.3);
    c.save();c.clip(new Path2D(bell));
    for(let i=0;i<7;i++) {
      const x=14+i*45;
      path(`M149 15Q${x} 22 ${x} 180Q${x+56} 207 ${x+49} 152Q${x+43} 32 149 15`,i%2?'#ffffff12':'#5037af14');
    }
    glow(148,72,99,'#a2fcff',.67);
    for(let i=0;i<86;i++) {
      const x=rand()*248+26,y=rand()*136+24,r=rand()**3*4+.55;
      if (y<80 || x<69 || x>230 || y>146) oval(x,y,r,r*.86,'#dcffff92');
    }
    c.restore();
    path('M53 87Q77 33 139 31Q85 40 65 88Q56 97 53 87','#efffffc7');
    oval(51,104,4,7,'#fff9fcba',.4);
    path('M33 146Q57 171 77 149Q111 179 150 157Q189 179 223 149Q243 171 267 146',null,'#eee2ffb3',3.5);
    for(const x of [102,198]) {
      const cheek=x<150?77:223;
      glow(cheek,132,21,'#ff91cc',.96);oval(cheek,132,13,6,'#ffacd5ba');
      if(smiling) {
        path(`M${x-11} 118q11-17 22 0`,null,'#282453',5);
      } else {
        oval(x,115,11.2,15.3,'#1f2257');oval(x,119,7,9,'#363476');
        oval(x-3,110,4.8,5,'#ffffff');oval(x+3,120,2.3,2.3,'#a9eaff');
      }
    }
    path('M139 130Q150 143 161 130',null,'#372859',4);
    glow(150,66,34,'#fff2a4',.86);star(150,66,15,'#fffce0');
    star(130,55,4.5,'#fff4cd');star(168,77,3.6,'#fff4cd');
    for (const [x,y] of [[41,159],[83,160],[150,169],[215,160],[259,158]]) {
      glow(x,y,18,'#ffb3f9',.75);oval(x,y,3.5,3.5,'#fff8ee');
    }
    return canvas;
  }

  function ribbon(tone) {
    const {canvas,path,grad,oval,glow}=paint(88,260,2);
    path('M36 0C14 58 81 70 44 135C15 183 63 202 40 254C87 205 25 189 59 134C100 67 44 51 60 0Z',
      grad(0,255,'#8368d2',tone+'ce','#ffaef692',tone+'07'),tone+'94',1.7);
    path('M39 5C31 54 78 87 48 134C24 181 66 203 45 244',null,'#ffeaff9a',2);
    for(const [x,y] of [[52,46],[61,92],[44,151],[50,217]]) {
      glow(x,y,10,tone,.74);oval(x,y,2.7,2.7,'#fff6ff');
    }
    return canvas;
  }

  function bubble(type,tone) {
    const {canvas,c,oval,path,grad,glow,star,rand}=paint(160,160,2);
    glow(80,80,80,tone,.53);
    const shell=grad(18,140,'#c7faffca',tone+'63','#25367c90','#29195993',tone+'bb');
    oval(80,80,59,59,shell);
    c.strokeStyle=grad(18,140,'#fffef8',tone,tone+'aa','#f1e7ff');c.lineWidth=2.4;c.stroke();
    for (let i=0;i<24;i++) {
      const a=rand()*PI*2,d=rand()*53;
      oval(80+cos(a)*d,80+sin(a)*d,1.2,1.2,'#fdfffd92');
    }
    const edge='#413165',gold='#ffed93';
    if (type===0) {
      // Open journal with a ribbon bookmark.
      path('M36 60Q58 47 80 62Q101 47 124 60L119 111Q100 104 80 115Q60 103 41 111Z','#a2517f',edge,3);
      path('M40 54Q60 45 80 59Q100 45 120 54L115 103Q98 95 80 107Q62 95 45 103Z',grad(50,108,'#fffdea','#ffdba2'),edge,2.3);
      path('M80 60V105M50 66Q61 63 73 69M51 77Q62 74 73 80M52 88Q65 86 70 91M89 69Q99 62 110 66M89 80Q98 74 108 77',null,'#b76c5c',2.4);
      path('M96 98V119L101 114L106 119V98Z','#4bdeca',edge,1.5);star(78,45,8,gold);
    } else if (type===1) {
      // A small sun-fish.
      path('M99 77Q119 59 128 61Q119 83 128 100Q109 100 99 88M61 65Q68 40 82 50L97 67M71 98Q85 130 95 96',grad(54,104,'#ffb152','#f75b75'),edge,2.7);
      oval(75,81,34,24,grad(57,105,'#ffe98a','#ff9a3e','#f76660'));c.strokeStyle=edge;c.lineWidth=2.4;c.stroke();
      path('M66 59Q55 81 68 103M92 63Q81 81 95 99',null,'#fff3d2',7);
      oval(54,79,4.6,5.5,edge);oval(53,77,2,2,'white');
      path('M77 85Q97 66 92 88Q88 99 77 85Z','#ffad40',edge,2);star(110,49,8,gold);
    } else if(type===2) {
      // Brass compass.
      oval(80,42,9,10,'#413867');c.strokeStyle=gold;c.lineWidth=4;c.stroke();
      for(const [r,color] of [[39,'#8d4a42'],[37,'#ffd978'],[31,'#65406b'],[28,'#323d76']]) oval(80,83,r,r,color);
      for(let i=0;i<12;i++) oval(80+cos(i*PI/6)*24,83+sin(i*PI/6)*24,1.5,1.5,gold);
      path('M95 56L87 90L66 110L73 76Z','#fff0bb',edge,2);
      path('M95 56L87 90L73 76Z','#ff696b');oval(80,83,4.5,4.5,gold);star(110,58,7,'white');
    } else if(type===3) {
      // Dreaming crescent.
      glow(73,86,51,'#ffad57',.79);
      path('M91 45C44 73 79 118 117 88C111 125 55 134 43 90C36 61 62 38 91 45Z',grad(38,118,'#fffddd','#ffdf77','#f29a48'),'#fff4ae',2);
      path('M55 89Q62 96 68 87',null,edge,3);oval(63,99,6,3,'#fb9181');
      star(100,67,16,'#fff9bd');star(114,45,5,'#ffec9b');star(84,80,5,'white');
    } else if(type===4) {
      // A miniature garden.
      path('M80 107Q34 93 40 68Q77 66 80 107Q96 67 123 68Q123 105 80 107Z',grad(68,110,'#c6fa92','#4acc9f','#25567a'),edge,2.5);
      path('M80 74V107',null,'#398985',5);
      for (let i=0;i<6;i++) {
        const a=i*PI/3;
        oval(80+cos(a)*16,63+sin(a)*16,15,10,grad(37,84,'#ffeada','#ffa7bf','#d6529e'),a);
      }
      oval(80,63,12,12,gold);oval(78,59,6,4,'#fffbd6');
      path('M58 98Q80 105 102 98L95 119H65Z','#fa906c',edge,2.5);star(119,54,7,gold);
    } else if(type===5) {
      // Sealed letter.
      c.save();c.translate(80,82);c.rotate(-.15);
      path('M-39-24H39V26H-39Z',grad(-24,26,'#fff7e1','#ffd18b'),edge,3);
      path('M-39 25L-10 0M39 25L10 0',null,'#d29062',2.5);
      path('M-39-24L0 6 39-24Z','#fff7d8','#b57463',2.5);
      path('M0 15Q-22 0-12-7Q-6-11 0-4Q7-12 13-6Q20 2 0 15','#fa6888','#ab4c75',2);
      c.restore();star(102,43,8,gold);
    } else if(type===6) {
      // A mountain sunrise.
      oval(98,64,21,21,grad(45,82,'#fffcc7','#ffa747'));
      path('M35 102L67 45L86 77L99 62L125 103Z',grad(45,103,'#c9eaff','#566bb4','#374871'),edge,2.5);
      path('M67 46L82 72L72 68L67 77L61 65L53 72ZM99 63L109 80L100 76L93 82L90 75Z','#fffaf0');
      path('M34 103Q69 87 122 106Q94 128 49 113Z',grad(96,119,'#97edc2','#34a5a0'));star(49,50,7,gold);
    } else {
      // Two faceted crystals.
      path('M55 101L62 55L83 37L100 56L102 102L80 118Z',grad(37,118,'#faf2ff','#f496ff','#874ef3'),edge,2.5);
      path('M83 38L75 61L79 117L56 100L62 55Z','#f7caff');
      path('M55 100L49 77L33 74L29 93L52 112L68 111ZM97 102L103 71L119 62L128 77L118 104Z',grad(68,110,'#bffff0','#4294e0'),edge,2);
      path('M63 55L75 61L99 56M75 61L79 113M103 72L113 80L128 77M113 80L109 102',null,'#fff5f5',2);star(93,54,12,'white');
    }
    path('M33 65Q38 43 61 34',null,'#ffffffbd',5.6);
    oval(69,31,4.1,2.8,'#ffffffbf');path('M99 130Q123 122 131 101',null,'#ffe6f288',3.2);
    star(129,48,8,'#fffdf6');star(34,109,4.5,'#fffef3');
    return canvas;
  }

  function dart() {
    const {canvas,grad,path,oval}=paint(70,40,2);
    path('M16 18Q40-6 67 18Q46 41 16 22L1 33Q6 21 2 8Z',grad(5,33,'#fcff99','#ffab63','#ef6f94'));
    path('M31 10Q26 19 32 28M43 8Q37 19 46 29',null,'#fff9d3',4);
    oval(55,17,2.6,2.6,'#352654');return canvas;
  }
  function mote(tone,air=false) {
    const {canvas,c,glow,star,oval}=paint(48,48);
    if(air) {
      oval(24,24,20,20,'#cafbff0b');c.strokeStyle='#aeebff83';c.lineWidth=2;c.stroke();
      oval(15,12,5,2.3,'#f3ffffd9',-.59);oval(34,38,3,1.2,'#b7ffffab',-.56);
    } else {
      glow(24,24,24,tone,.98);star(24,24,6,'#ffffff');
    }
    return canvas;
  }
  return {paint,sea,reef,jelly,ribbon,bubble,dart,mote};
})();
