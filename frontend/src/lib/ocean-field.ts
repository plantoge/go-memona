import * as T from 'three';

// Seeded filaments keep the same landmarks across searches and revisits.
export function oceanField(compact: boolean) {
  let seed = 119;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const xyz: number[] = [], rgb: number[] = [], sizes: number[] = [];
  const { sin, cos, sqrt } = Math;
  function dot(x:number,y:number,z:number,size:number,gold=false) {
    xyz.push(x,y,z); sizes.push(size);
    const v = .3 + random() * .7;
    if (gold) rgb.push(v,.72*v,.34*v);
    else rgb.push(.22*v,.93*v,v);
  }
  const density = compact ? .34 : 1;
  for(let i=0;i<6500*density;i++) dot(random()*3200-1600,random()*1900-950,random()*1200-850,1+random()**5*6,random()<.07);
  // A layered ribbon of plankton, folded into long flowing strands.
  for(let j=0;j<46*density;j++) {
    const f=random();
    for(let i=0;i<240;i++) {
      const x=random()*2300-1150;
      dot(x,135*sin(x*.005+f)-185+f*65+32*sin(x*.011+f*3)+random()*8,-180+f*160,1+random()*2,f<.16);
    }
  }
  for(const [cx,cy,cz,r,tilt,warm] of [[-80,25,-45,125,-.45,0],[420,130,-130,74,.65,1],[-480,210,-220,68,-.8,0],[300,-230,-70,40,.5,0],[-340,-154,40,47,.9,1]]) {
    const local=(x:number,y:number,z:number,s:number)=>dot(cx+r*(x*cos(tilt)-y*sin(tilt)),cy+r*(x*sin(tilt)+y*cos(tilt)),cz+z*r,s,!!warm);
    for(let i=0;i<r*39*density;i++) {
      const a=random()*6.283, b=random()*1.78, u=sin(b)*(1+.035*cos(14*a)*sin(b));
      local(u*cos(a),.87*cos(b)+.046*sin(a*12)*u,u*sin(a),1+random()*2.6);
    }
    for(let j=0;j<36*density;j++) {
      const a=random()*6.283, l=.6+random()*1.75;
      for(let k=0;k<100;k++) {
        const t=k*l/100;
        local(cos(a)*(.94-.13*t)+.13*sin(6*t+a)+.2*t*t,-.14-t+.04*sin(a*12),sin(a)+.16*sin(t*5),k===99?6:1.8-t*.42);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('tint',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('diameter',new T.Float32BufferAttribute(sizes,1));
  const uniforms={time:{value:0}, strength:{value:1}, ratio:{value:1}, drift:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 tint; attribute float diameter; uniform float time,ratio; uniform vec2 drift; varying vec3 light;
    void main(){vec3 p=position; p.x+=12.*sin(.012*p.y+time*.36)+drift.x*(1.+p.z*.002);
    p.y+=8.*sin(p.x*.01+time*.28)+drift.y; vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v; gl_PointSize=ratio*diameter*clamp(1000./max(1.,-v.z),.6,2.8);
    light=tint*(.78+.22*sin(time+p.x))*(1.-smoothstep(950.,2600.,-v.z));}`,
    fragmentShader:`varying vec3 light; uniform float strength; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(light,strength*(1.-smoothstep(.0,.5,d)));}`});
  return {points:new T.Points(geo,mat), uniforms, dispose(){geo.dispose();mat.dispose();}};
}
