import type {GraphData} from './types.ts';

// Traces originate at memories. Only explicit relations connect two nodes.
export function oceanParticles(data:GraphData,base:Float32Array,budget:number){
  const xyz:number[]=[],rgb:number[]=[],sizes:number[]=[];
  const {nodes,edges}=data;
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const paths=edges.map(e=>[ids.get(e.from)!,ids.get(e.to)!]);
  const outgoing=nodes.map(()=>[] as number[]);
  for(const [a,b] of paths)outgoing[a].push(b);
  const samples=Math.min(220,Math.floor(budget/Math.max(1,nodes.length)));
  nodes.forEach((n,i)=>{
    const x=base[3*i],y=base[3*i+1],z=base[3*i+2];
    const links=outgoing[i];
    const strands=Math.max(1,Math.min(links.length||3,Math.floor(samples/14)));
    const steps=Math.floor(samples/strands);
    for(let j=0;j<strands;j++){
      const b=links[j];
      const dx=b===undefined?-(40+10*j):base[b*3]-x;
      const dy=b===undefined?12*Math.sin(x*.02+j):base[b*3+1]-y;
      const dz=b===undefined?6*j:base[b*3+2]-z;
      for(let k=0;k<steps;k++){
        const t=k/steps, arc=t*(1-t),wave=Math.sin(t*6+x*.02+j*.6);
        const intensity=(b===undefined?1-t:.57+.24*wave)*(n.archived?.28:1);
        xyz.push(x+dx*t+dy*.28*arc,y+dy*t-dx*.28*arc+arc*wave*16,z+dz*t+arc*wave*10);
        sizes.push(1.5+intensity*1.4);
        if(n.is_project_summary)rgb.push(intensity,.68*intensity,.25*intensity);
        else rgb.push(.16*intensity,.86*intensity,intensity);
      }
    }
  });
  return {xyz,rgb,sizes};
}
