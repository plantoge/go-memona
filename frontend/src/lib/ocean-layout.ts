import type {GraphData} from './types.ts';

// Turn the project reef beds upright on portrait screens. Keep the same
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
  if(!nodes.length)return positions;
  const degree=new Uint32Array(nodes.length);
  for(const edge of edges){degree[ids.get(edge.from)!]++;degree[ids.get(edge.to)!]++;}
  // Give the summary the reef-root position. If absent, use the most connected
  // memory. Ordering by degree puts the remaining notes on stable branches.
  const projects=[...groups.keys()].sort().map(key=>{
    const members=groups.get(key)!.sort((a,b)=>Number(!!nodes[b].is_project_summary)-Number(!!nodes[a].is_project_summary)
      ||degree[b]-degree[a]||nodes[a].id.localeCompare(nodes[b].id));
    const branches=Math.min(8,Math.max(5,Math.ceil(Math.sqrt(members.length/1.6))));
    const depth=Math.ceil(Math.max(0,members.length-1)/branches);
    const radius=1.8+depth*1.12;
    return {members,branches,depth,radius,diameter:2*radius+1.8};
  }).sort((a,b)=>b.members.length-a.members.length);

  // Choose the row length that gives the largest common spacing. Reserve the
  // full outer diameter even for a partially populated ring.
  let pitch=0,columns=1;
  for(let n=1;n<=projects.length;n++){
    let width=0,height=0;
    for(let i=0;i<projects.length;i++){
      if(i<n)width+=projects[i].diameter;
      if(i%n===0)height+=projects[i].diameter;
    }
    const fit=Math.min(900/width,570/height);
    if(fit>pitch){pitch=fit;columns=n;}
  }
  let top=0;
  for(let start=0;start<projects.length;start+=columns){
    const row=projects.slice(start,start+columns),height=Math.max(...row.map(p=>p.diameter));
    let left=-row.reduce((sum,p)=>sum+p.diameter,0)/2;
    for(const {members,branches,depth,radius,diameter} of row){
      const cx=left+diameter/2,cy=top-height/2;
      positions.set([cx*pitch,cy*pitch,0],3*members[0]);
      // Grow a few curved arms from the project root. The arrangement is
      // deterministic, asymmetric, and still leaves every note visible.
      for(let j=1;j<members.length;j++){
        const arm=(j-1)%branches,step=Math.floor((j-1)/branches)+1;
        const baseAngle=arm*Math.PI*2/branches-Math.PI/2;
        const angle=baseAngle+Math.sin(arm*3.71+step*.33)*.14;
        const radial=Math.min(radius-.55,.56+step*1.08+Math.sin(arm*2.4+step)*.16);
        const bend=Math.sin(step*1.18+arm*1.73)*(.28+step*.09);
        const lateral=Math.cos(baseAngle)*bend;
        const forward=Math.sin(baseAngle)*bend;
        const taper=1+Math.sin(arm*4.1+step)*.08;
        const x=cx+(Math.cos(angle)*radial+lateral)*taper;
        const y=cy+(Math.sin(angle)*radial+forward)*taper;
        const z=(arm-(branches-1)/2)*.18+Math.sin(step*1.8+arm*1.3)*.22;
        positions.set([x*pitch,y*pitch,z*pitch],3*members[j]);
      }
      left+=diameter;
    }
    top-=height;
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

// Measure once when the graph changes. The minimum gap is invariant under
// portrait rotation and scales with the camera in both renderers.
export function oceanSpacing(positions:Float32Array){
  let nearest=Infinity;
  for(let i=0;i<positions.length;i+=3)for(let j=0;j<i;j+=3){
    const x=positions[i]-positions[j],y=positions[i+1]-positions[j+1];
    nearest=Math.min(nearest,x*x+y*y);
  }
  return Math.sqrt(nearest);
}
