import type {GraphData} from './types.ts';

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
  return positions;
}
