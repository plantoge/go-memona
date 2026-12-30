export function oceanParticles(density:number){
  let seed = 119;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const xyz: number[] = [], rgb: number[] = [], sizes: number[] = [];
  const { sin, cos, sqrt } = Math;
  function dot(x:number,y:number,z:number,size:number,gold=false) {
    xyz.push(x,y,z); sizes.push(size);
    const v = .3 + random() * .7;
    if (gold) rgb.push(v,.72*v,.34*v);
    else rgb.push(.22*v,.93*v,v);
  }

  for(let i=0;i<6500*density;i++) dot(random()*3200-1600,random()*1900-950,random()*1200-850,1+random()**5*6,random()<.07);
  // A layered ribbon of plankton, folded into long flowing strands.
  for(let j=0;j<46*density;j++) {
    const f=random();
    for(let i=0;i<240;i++) {
      const x=random()*2300-1150;
      dot(x,135*sin(x*.005+f)-185+f*65+32*sin(x*.011+f*3)+random()*8,-180+f*160,1+random()*2,f<.16);
    }
  }
  for(const [cx,cy,cz,r,tilt,warm] of [[-80,25,-45,125,-.45,0],[420,130,-130,74,.65,1],[-480,210,-220,68,-.8,0],[300,-230,-70,40,.5,0],[-340,-154,40,47,.9,1]]) {
    const local=(x:number,y:number,z:number,s:number)=>dot(cx+r*(x*cos(tilt)-y*sin(tilt)),cy+r*(x*sin(tilt)+y*cos(tilt)),cz+z*r,s,!!warm);
    for(let i=0;i<r*39*density;i++) {
      const a=random()*6.283, b=random()*1.78, u=sin(b)*(1+.035*cos(14*a)*sin(b));
      local(u*cos(a),.87*cos(b)+.046*sin(a*12)*u,u*sin(a),1+random()*2.6);
    }
    for(let j=0;j<36*density;j++) {
      const a=random()*6.283, l=.6+random()*1.75;
      for(let k=0;k<100;k++) {
        const t=k*l/100;
        local(cos(a)*(.94-.13*t)+.13*sin(6*t+a)+.2*t*t,-.14-t+.04*sin(a*12),sin(a)+.16*sin(t*5),k===99?6:1.8-t*.42);
      }
    }
  }
  return {xyz,rgb,sizes};
}
