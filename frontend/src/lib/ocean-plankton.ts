import type {GraphNode} from './types.ts';

// One transparent sprite per palette, shared by WebGL points and the light canvas.
const palettes = [
  ['#25e9df', '#057e93', '#9ffff9'],
  ['#ffb451', '#bc5840', '#ffea9f'],
  ['#83a5c2', '#35536e', '#b7cad9'],
  ['#51f5ab', '#107861', '#adffdc'],
  ['#83dcff', '#236f9a', '#b9efff'],
  ['#74aeff', '#284e9a', '#badaff'],
];

export function planktonStyle(node:GraphNode) {
  const index = node.archived ? 2 : node.is_project_summary ? 1 : node.status==='active' ? 3 :
    node.kind==='skill' ? 4 : node.kind==='decision' ? 5 : 0;
  return {index, ink:palettes[index][2], scale:index===1 ? 1.55 : 1};
}

export function planktonSize(count:number, width:number, detail:number) {
  const sparse = Math.min(1, Math.sqrt(10 / Math.max(1,count)));
  const base = (count>180 ? 21 : 26) + 54*sparse;
  return base * (width<600 ? .69 : 1) * (1 + .55*detail);
}

export const tileSize = 128;
const cellRadius = 22;
export function planktonRadius(diameter:number) {
  return diameter * cellRadius / tileSize;
}

export function planktonAtlas() {
  const atlas = document.createElement('canvas');
  atlas.width = tileSize * palettes.length;
  atlas.height = tileSize;
  const ctx = atlas.getContext('2d')!;
  palettes.forEach(([body,shade,ink],i)=>{
    ctx.setTransform(1,0,0,1,(i+.5)*tileSize,tileSize/2);
    const glow = ctx.createRadialGradient(0,0,14,0,0,63);
    glow.addColorStop(0,body+'ab');
    glow.addColorStop(.45,body+'38');
    glow.addColorStop(1,body+'00');
    ctx.fillStyle=glow;
    ctx.fillRect(-64,-64,128,128);
    ctx.save();
    ctx.strokeStyle=i===1 ? '#98fff9' : ink;
    ctx.lineCap='round';
    for(let arm=0;arm<6;arm++) {
      ctx.rotate(Math.PI/3);
      ctx.beginPath();
      ctx.moveTo(19,0);
      if(arm%2) {
        ctx.lineWidth=1.8;ctx.globalAlpha=.56;
        ctx.bezierCurveTo(30,1,34,-5,32,-12);
      } else {
        ctx.lineWidth=3;ctx.globalAlpha=.96;
        ctx.bezierCurveTo(36,-17,58,-8,49,12);
      }
      ctx.stroke();
    }
    ctx.restore();
    const cell = ctx.createRadialGradient(-8,-9,0,0,0,23);
    cell.addColorStop(0,'#ffffff');
    cell.addColorStop(.25,ink);
    cell.addColorStop(.56,body);
    cell.addColorStop(1,shade);
    ctx.fillStyle=cell;ctx.strokeStyle=ink;ctx.lineWidth=2.3;
    ctx.beginPath();ctx.arc(0,0,cellRadius,0,2*Math.PI);ctx.fill();ctx.stroke();
    if(i===1){
      ctx.fillStyle='#fff6cc';
      ctx.beginPath();ctx.arc(8,6,2.8,0,Math.PI*2);ctx.fill();
    }
  });
  return atlas;
}

// Prioritize the focused memory, then a few summaries. Reveal more on zoom.
export function planktonLabels(ctx:CanvasRenderingContext2D,nodes:GraphNode[]) {
  const names=nodes.map(n=>n.title.length>36?n.title.slice(0,35)+'…':n.title);
  const widths=new Float32Array(nodes.length);
  const summaries=nodes.flatMap((n,i)=>n.is_project_summary?[i]:[]);
  const styles=nodes.map(planktonStyle);
  return (points:{x:number;y:number;z?:number}[],w:number,h:number,size:number,hover:number,
          showAll:boolean,selected=-1,near?:Set<number>)=>{
    const boxes:number[][]=[];
    ctx.font='500 13px system-ui';ctx.globalAlpha=1;ctx.lineWidth=1;
    function label(i:number,focus=false){
      if(i<0||boxes.length>=32||boxes.some(b=>b[3]===i))return;
      const p=points[i];
      if(Math.abs(p.z??0)>1||p.x<0||p.x>w||p.y<55||p.y>h||w<48)return;
      const width=Math.min(w-16,widths[i] ||= ctx.measureText(names[i]).width+20);
      const x=Math.max(8,Math.min(w-width-8,p.x-width/2));
      const gap=Math.max(15,size*styles[i].scale*.42);
      const bottom=h-(w<=680 && h>480?108:76);
      const y=p.y+gap+28>bottom?p.y-gap-28:p.y+gap;
      if(y<65||y+27>bottom||boxes.some(([l,r,b])=>x<r+5&&x+width>l-5&&Math.abs(y-b)<31))return;
      boxes.push([x,x+width,y,i]);
      const ink=styles[i].ink;
      ctx.fillStyle='#062838f2';ctx.strokeStyle=ink+(focus?'bb':'66');
      ctx.beginPath();ctx.roundRect(x,y,width,27,8);ctx.fill();ctx.stroke();
      ctx.fillStyle=focus||nodes[i].is_project_summary?ink:'#dbf9ff';
      ctx.fillText(names[i],x+10,y+18,width-20);
    }
    label(hover,true);label(selected,true);
    if(selected>=0){near?.forEach(i=>label(i));return;}
    const limit=w<600?2:5;
    for(const i of summaries){if(boxes.length>=limit)break;label(i);}
    if(showAll||nodes.length<=limit){
      for(let i=0;i<nodes.length&&boxes.length<32;i++)label(i);
    }
  };
}
