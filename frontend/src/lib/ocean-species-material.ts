import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { oceanSpeciesInfo } from './ocean-species';

export function oceanSpeciesTexture(species:'coral'|'jellyfish'){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Tekstur organisme tidak tersedia');
  ctx.scale(1.28,1.28);
  const path=new Path2D(oceanSpeciesInfo[species].body);
  ctx.fillStyle=species==='coral'?'#e3ffff':'#c1fcff82';
  ctx.strokeStyle='#efffff';
  ctx.shadowColor='#b8ffffb0';
  ctx.shadowBlur=10;
  ctx.fill(path);
  if(species==='jellyfish'){
    ctx.lineWidth=2.8;
    ctx.stroke(path);
  }
  ctx.shadowBlur=5;
  ctx.lineWidth=3;
  ctx.lineCap='round';
  if(species==='jellyfish')ctx.stroke(new Path2D(oceanSpeciesInfo.jellyfish.detail));
  if(species==='coral'){
    ctx.fillStyle='#fff';
    for(const [x,y] of oceanSpeciesInfo.coral.tips){
      ctx.beginPath();ctx.arc(x,y,2.4,0,2*Math.PI);ctx.fill();
    }
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export function organismMaterial(map:CanvasTexture,color:string,opacity:number){
  return new MeshBasicMaterial({map,color,opacity,transparent:true,depthWrite:false});
}
