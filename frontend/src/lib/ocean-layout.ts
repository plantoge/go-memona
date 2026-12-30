import type {GraphData} from './types.ts';

// Turn the wide project bands upright on portrait screens. Keep the same
// node indices and update both the projected nodes and their particle trails.
export function orientOcean(positions:Float32Array,portrait:boolean){
  const sign=portrait?1:-1;
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i];
    positions[i]=-sign*positions[i+1];
    positions[i+1]=sign*x;
  }
}

// Leave room for the stacked counter and controls, even on short phones.
export function oceanHeight(w:number,h:number){
  const inset = w<=680 && h>480 ? 120 : 78;
  return Math.max(.35,1-2*inset/h);
}

export function oceanScale(positions:Float32Array,w:number,h:number){
  let halfWidth=0,halfHeight=0;
  for(let i=0;i<positions.length;i+=3){
    halfWidth=Math.max(halfWidth,Math.abs(positions[i]));
    halfHeight=Math.max(halfHeight,Math.abs(positions[i+1]));
  }
  return Math.min(w*.44/(halfWidth+10),h*Math.min(.7,oceanHeight(w,h))*.5/(halfHeight+10),Math.max(w,h)/760);
}

// Keep breathing room around the projected bounds, including nearer nodes.
export function oceanDistance(base:Float32Array,aspect:number,fov:number,heightFraction=.72){
  const slope=Math.tan(fov*Math.PI/360);
  let distance=860;
  for(let i=0;i<base.length;i+=3){
    const width=(Math.abs(base[i])+10)/(.88*aspect);
    const height=(Math.abs(base[i+1])+10)/Math.min(.72,heightFraction);
    distance=Math.max(distance,base[i+2]+Math.max(width,height)/slope);
  }
  return distance;
}

export function oceanLayout({nodes,edges}:GraphData) {
  const groups=new Map<string,number[]>();
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  nodes.forEach((n,i)=>{
    if(!groups.has(n.project)) groups.set(n.project,[]);
    groups.get(n.project)!.push(i);
  });
  const positions=new Float32Array(nodes.length*3);
  const tau=2.399963;
  [...groups.keys()].sort().forEach((key,g)=>{
    const members=groups.get(key)!.sort((a,b)=>Number(!!nodes[b].is_project_summary)-Number(!!nodes[a].is_project_summary)||nodes[a].id.localeCompare(nodes[b].id));
    const spread=Math.sqrt(g/groups.size), scale=1/Math.sqrt(groups.size);
    members.forEach((id,j)=>{
      const r=Math.sqrt(j/members.length)*scale, a=j*tau+g;
      // Bend each project into a flowing band while retaining stable node order.
      const x=410*spread*Math.cos(g*tau)+385*r*Math.cos(a);
      const y=185*spread*Math.sin(g*tau)+162*r*Math.sin(a)+74*Math.sin(x*.009+g*.65);
      positions.set([x,y,85*Math.sin(x*.012+g)+60*Math.sin(a*3)*r],3*id);
    });
  });
  const base=positions.slice(), degree=new Uint32Array(nodes.length);
  const pairs=edges.map(e=>[ids.get(e.from)!,ids.get(e.to)!]);
  for(const [a,b] of pairs){degree[a]++;degree[b]++;}
  for(const [a,b] of pairs) for(let k=0;k<3;k++){
    const delta=(base[b*3+k]-base[a*3+k])*.13;
    positions[a*3+k]+=delta/degree[a]; positions[b*3+k]-=delta/degree[b];
  }
  for(let axis=0;axis<2;axis++){
    let min=Infinity,max=-Infinity;
    for(let i=axis;i<positions.length;i+=3){
      min=Math.min(min,positions[i]);max=Math.max(max,positions[i]);
    }
    for(let i=axis;i<positions.length;i+=3)positions[i]-=(min+max)/2;
  }
  return positions;
}
