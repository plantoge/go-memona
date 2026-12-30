const AXES=6;

function hashID(id:string){
  let seed=2166136261;
  for(let i=0;i<id.length;i++)seed=Math.imul(seed^id.charCodeAt(i),16777619);
  return seed>>>0;
}

function value(seed:number,cell:number){
  let n=Math.imul(seed^cell,0x9e3779b1);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  n=Math.imul(n^(n>>>13),0xc2b2ae35);
  return ((n^(n>>>16))>>>0)/2147483648-1;
}

// Quintic value noise has zero first and second derivatives at cell boundaries.
function noise(seed:number,x:number){
  const cell=Math.floor(x), f=x-cell, smooth=f*f*f*(f*(f*6-15)+10);
  const a=value(seed,cell);
  return a+(value(seed,cell+1)-a)*smooth;
}

export function organicMotion(id:string,radius:number){
  const root=hashID(id), seed=new Uint32Array(AXES), amplitude=new Float32Array(AXES), speed=new Float32Array(AXES), phase=new Float32Array(AXES);
  const drift=Math.min(13,radius*.72);
  for(let axis=0;axis<AXES;axis++){
    seed[axis]=Math.imul(root^(axis+1),0x9e3779b1);
    amplitude[axis]=(axis<3?drift:.18)*(.65+.35*value(seed[axis],12));
    speed[axis]=(.23+.07*value(seed[axis],21))*(axis<3?1:.68);
    phase[axis]=64*(1+value(seed[axis],29));
  }
  return {seed,amplitude,speed,phase};
}

export const MAX_CURRENT_DRIFT = Math.hypot(15, 6, 10);

export function currentPhase(x:number,y:number,z:number){
  return [x*.003+y*.0016+z*.0013, y*.002-x*.001+z*.0017, z*.004+y*.0015+x*.001];
}

export function addDeepCurrent(phase:number[],seconds:number,out:Float32Array){
  // Nearby anchors sample the same traveling current with a small spatial lag.
  out[0]+=15*noise(1351,seconds*.28-phase[0]);
  out[1]+=6*noise(2849,seconds*.21-phase[1]+4.3);
  out[2]+=10*noise(3407,seconds*.24-phase[2]+8.6);
}

// The same pose drives the rendered mesh, raycast, labels and edge endpoints.
export function sampleOrganic(motion:ReturnType<typeof organicMotion>,seconds:number,out:Float32Array,detail=true){
  const {seed,amplitude,speed,phase}=motion;
  for(let axis=0;axis<AXES;axis++){
    const x=phase[axis]+seconds*speed[axis];
    const drift=noise(seed[axis],x);
    const float=detail?noise(seed[axis]^0x73d2ad,x*1.83+.71):drift;
    out[axis]=amplitude[axis]*(.72*drift+.28*float);
  }
}
