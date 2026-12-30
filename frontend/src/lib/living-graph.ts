import type {GraphData} from './types.ts';

export interface LiquidLink {a:number; b:number; type:'related_to'|'supersedes'; strength:number}

// Liquid connections come only from explicit edges. Reciprocal related_to
// edges merge into one thicker tube; supersedes keeps its direction.
export function liquidLinks({nodes,edges}:GraphData){
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const merged=new Map<string,LiquidLink>();
  let hidden=0;
  for(const e of edges){
    const a=ids.get(e.from),b=ids.get(e.to);
    if(a===undefined||b===undefined){hidden++;continue;}
    if(e.type==='related_to'){
      const key=`r:${Math.min(a,b)}:${Math.max(a,b)}`,old=merged.get(key);
      if(old){if(old.a!==a)old.strength=1.3;continue;}
      merged.set(key,{a,b,type:e.type,strength:1});
    }else if(!merged.has(`s:${a}:${b}`))merged.set(`s:${a}:${b}`,{a,b,type:e.type,strength:1.4});
  }
  return {links:[...merged.values()],hidden};
}

export function hash(text:string){
  let h=2166136261;
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)/4294967296;
}

export function liquidDegrees(count:number,links:LiquidLink[]){
  const degree=new Uint32Array(count);
  for(const {a,b} of links){degree[a]++;degree[b]++;}
  return degree;
}

// Radius in layout units: summaries and well connected notes are larger, but
// never large enough to swallow the nearest neighbour.
export function liquidRadius(spacing:number,degree:number,summary:boolean){
  const r=spacing*.26*(summary?1.4:1)*(1+.12*Math.log2(1+degree));
  return Math.min(r,spacing*.46);
}

// Cubic Bézier control points per link (p0,c1,c2,p3). The bend is
// deterministic per pair of note IDs, so the network keeps its shape.
export function liquidCurves(positions:Float32Array,links:LiquidLink[],ids:string[]){
  const out=new Float32Array(links.length*12);
  links.forEach(({a,b},k)=>{
    const ax=positions[3*a],ay=positions[3*a+1],az=positions[3*a+2];
    const bx=positions[3*b],by=positions[3*b+1],bz=positions[3*b+2];
    const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy,bz-az)||1;
    const s=hash(ids[a]+'>'+ids[b]),bend=(s-.5)*.5*len,lift=(hash(ids[b]+ids[a])-.5)*.35*len;
    const nx=-dy/len,ny=dx/len;
    out.set([ax,ay,az,
      ax+dx*.3+nx*bend,ay+dy*.3+ny*bend,az+(bz-az)*.3+lift,
      ax+dx*.7+nx*bend*.6,ay+dy*.7+ny*bend*.6,az+(bz-az)*.7-lift*.5,
      bx,by,bz],k*12);
  });
  return out;
}
