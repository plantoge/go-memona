// Ambient particles are atmospheric decoration only. They have no note ID and
// never participate in relationship lines, hit testing, labels, or selection.
export function ambientParticles(count:number){
  const xyz:number[]=[];
  const rgb:number[]=[];
  const sizes:number[]=[];
  let seed=0x6d2b79f5;
  const random=()=>{
    seed=Math.imul(seed^seed>>>15,1|seed);
    seed^=seed+Math.imul(seed^seed>>>7,61|seed);
    return ((seed^seed>>>14)>>>0)/4294967296;
  };
  const total=Math.max(0,Math.floor(count));
  for(let i=0;i<total;i++){
    const depth=random(),angle=i*2.3999632297+random()*.45;
    const radius=220+random()*1050;
    xyz.push(Math.cos(angle)*radius,Math.sin(angle)*radius*.58,(depth-.5)*1100);
    const blue=.72+random()*.28, cyan=.35+random()*.4;
    rgb.push(.08*cyan,.45*cyan,blue);
    sizes.push(.8+random()*1.8);
  }
  return {xyz,rgb,sizes};
}
