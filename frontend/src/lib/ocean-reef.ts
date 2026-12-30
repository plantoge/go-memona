import type {GraphNode} from './types.ts';

// One transparent coral-polyp sprite per palette, shared by WebGL and Canvas.
const palettes = [
  ['#60dace', '#167595', '#c4fffa'],
  ['#ffcb78', '#be6a36', '#ffedb0'],
  ['#83a5c2', '#35536e', '#b7cad9'],
  ['#51f5ab', '#107861', '#adffdc'],
  ['#83dcff', '#236f9a', '#b9efff'],
  ['#74aeff', '#284e9a', '#badaff'],
];

export function reefStyle(node:GraphNode) {
  const index = node.archived ? 2 : node.is_project_summary ? 1 : node.status==='active' ? 3 :
    node.kind==='skill' ? 4 : node.kind==='decision' ? 5 : 0;
  return {index, ink:palettes[index][2], scale:index===1 ? 1.55 : 1};
}

export function reefSize(count:number, width:number, detail:number,spacing:number) {
  const base=18+52*Math.min(1,Math.sqrt(5/Math.max(count,1)));
  const desired=base*(width<600?.78:1)*(1+.45*detail);
  return Math.min(desired,spacing*.86);
}

export const tileSize = 128;
const cellRadius = 32;
export function reefRadius(diameter:number) {
  return diameter * cellRadius / tileSize;
}

export function reefAtlas() {
  const atlas = document.createElement('canvas');
  atlas.width = tileSize * palettes.length;
  atlas.height = tileSize;
  const ctx = atlas.getContext('2d')!;
  palettes.forEach(([body,shade,ink],i)=>{
    ctx.setTransform(1,0,0,1,(i+.5)*tileSize,tileSize/2);
    const glow = ctx.createRadialGradient(0,0,30,0,0,63);
    glow.addColorStop(0,body+'54');
    glow.addColorStop(.45,body+'16');
    glow.addColorStop(1,body+'00');
    ctx.fillStyle=glow;
    ctx.fillRect(-64,-64,128,128);
    // Uneven branching arms make the memory particle read as a bioluminescent
    // polyp instead of a planet or a generic circular marker.
    ctx.save();ctx.strokeStyle=ink;ctx.lineCap='round';
    for(let arm=0;arm<8;arm++){
      const angle=arm*Math.PI/4+Math.sin(i*3+arm)*.08;
      ctx.save();ctx.rotate(angle);ctx.beginPath();ctx.moveTo(10,0);
      ctx.bezierCurveTo(28,-10,40,12,48+arm%3*7,Math.sin(arm*2.1)*14);
      ctx.lineWidth=arm%2?2.1:2.9;ctx.globalAlpha=.75;ctx.stroke();ctx.restore();
    }
    ctx.restore();
    const cell = ctx.createRadialGradient(-11,-13,1,0,0,cellRadius);
    cell.addColorStop(0,'#ffffff');
    cell.addColorStop(.25,ink);
    cell.addColorStop(.50,body);
    cell.addColorStop(.85,shade);
    cell.addColorStop(1,body);
    ctx.fillStyle=cell;ctx.strokeStyle=ink;ctx.lineWidth=2.3;
    ctx.beginPath();ctx.arc(0,0,cellRadius,0,2*Math.PI);ctx.fill();ctx.stroke();
    if(i===1){
      ctx.strokeStyle=ink+'bb';ctx.lineWidth=2;
      for(let arm=0;arm<5;arm++){
        ctx.save();ctx.rotate(arm*Math.PI*2/5);ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(51,Math.sin(arm*1.7)*10);ctx.stroke();ctx.restore();
      }
    }
  });
  return atlas;
}

// Prioritize the focused memory, then a few summaries. Reveal more on zoom.
export function reefLabels(ctx:CanvasRenderingContext2D,nodes:GraphNode[]) {
  const names=nodes.map(n=>n.title.length>36?n.title.slice(0,35)+'…':n.title);
  const details=nodes.map(n=>`${n.project} · ${n.kind}`);
  const widths=new Float32Array(nodes.length);
  const summaries=nodes.flatMap((n,i)=>n.is_project_summary?[i]:[]);
  const styles=nodes.map(reefStyle);
  const projects=new Map<string,number[]>();
  nodes.forEach((node,i)=>{
    if(!projects.has(node.project))projects.set(node.project,[]);
    projects.get(node.project)!.push(i);
  });
  return (points:{x:number;y:number;z?:number}[],w:number,h:number,size:number,hover:number,
          showAll:boolean,selected=-1,near?:Set<number>)=>{
    const boxes:number[][]=[];
    ctx.font='500 13px system-ui';ctx.globalAlpha=1;ctx.lineWidth=1;
    const bottom=h-(w<=680 && h>480?108:76);
    function clear(x:number,top:number,width:number,height:number,skip=-1){
      if(top<65||top+height>bottom||boxes.some(([l,r,b])=>x<r+5&&x+width>l-5&&Math.abs(top-b)<31))return false;
      return !points.some((q,j)=>{
        if(j===skip||Math.abs(q.z??0)>1)return false;
        const pad=reefRadius(size*styles[j].scale)+4;
        return q.x>x-pad&&q.x<x+width+pad&&q.y>top-pad&&q.y<top+height+pad;
      });
    }
    function label(i:number,focus=false){
      if(i<0||boxes.length>=32)return;
      const p=points[i];
      if(Math.abs(p.z??0)>1||p.x<0||p.x>w||p.y<55||p.y>h||w<48)return;
      if(boxes.some(([,,,j])=>Math.abs(points[j].x-p.x)<10&&Math.abs(points[j].y-p.y)<10))return;
      const text=focus?`${names[i]} · ${details[i]}`:names[i];
      const width=Math.min(w-16,widths[i] ||= ctx.measureText(text).width+20);
      const x=Math.max(8,Math.min(w-width-8,p.x-width/2));
      const gap=Math.max(12,size*styles[i].scale*.45);
      const candidates=[p.y+gap,p.y-gap-28];
      const y=candidates.find(top=>clear(x,top,width,27,i)) ??
        (focus&&!boxes.length?candidates.find(top=>top>=65&&top+27<=bottom):undefined);
      if(y===undefined)return;
      boxes.push([x,x+width,y,i]);
      const ink=styles[i].ink;
      ctx.fillStyle='#062838f2';ctx.strokeStyle=ink+(focus?'bb':'66');
      ctx.beginPath();ctx.roundRect(x,y,width,27,8);ctx.fill();ctx.stroke();
      ctx.fillStyle=focus||nodes[i].is_project_summary?ink:'#dbf9ff';
       ctx.fillText(text,x+10,y+18,width-20);
    }
    label(hover,true);label(selected,true);
    if(selected>=0){near?.forEach(i=>label(i));return;}
    const limit=w<600?2:5;
    if(!showAll&&nodes.length>16){
      if(projects.size>12||h<=480)return;
      ctx.font='500 12px system-ui';ctx.fillStyle='#bce4eb';
      for(const [project,indices] of projects){
        if(indices.length<2)continue;
        let left=Infinity,right=-Infinity,low=-Infinity;
        for(const i of indices){
          const p=points[i];
          if(Math.abs(p.z??0)>1)continue;
          left=Math.min(left,p.x);right=Math.max(right,p.x);low=Math.max(low,p.y);
        }
        if(left<0||right>w||right-left<48)continue;
        const max=Math.floor((right-left)/8);
        const text=project.length>max?project.slice(0,max-1)+'…':project;
        const width=ctx.measureText(text).width,x=(left+right-width)/2,y=low+reefRadius(size)+8;
        if(!clear(x,y,width,16))continue;
        boxes.push([x,x+width,y,-1]);
        ctx.fillText(text,x,y+12);
      }
      return;
    }
    for(const i of summaries){if(boxes.length>=limit)break;label(i);}
    if(showAll||nodes.length<=limit){
      for(let i=0;i<nodes.length&&boxes.length<32;i++)label(i);
    }
  };
}
