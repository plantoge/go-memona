import {ambientParticles} from './ocean-ambient.ts';
import type {GraphData} from './types.ts';
import * as T from 'three';

export function oceanField(compact:boolean,data:GraphData,base:Float32Array) {
  // `data` and `base` belong to memory particles. Ambient particles remain
  // independent so they cannot be mistaken for notes or relationships.
  void data;void base;
  const {xyz,rgb,sizes}=ambientParticles(compact?3600:8200);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('tint',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('diameter',new T.Float32BufferAttribute(sizes,1));
  const uniforms={time:{value:0}, strength:{value:1}, ratio:{value:1}, drift:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 tint; attribute float diameter; uniform float time,ratio; uniform vec2 drift; varying vec3 light;
    void main(){vec3 p=position; p.x+=4.*sin(.01*p.x+time*.35)+drift.x*(1.+p.z*.002);
    p.y+=3.*sin(p.x*.01+time*.29)+drift.y; vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v; gl_PointSize=ratio*diameter*clamp(1000./max(1.,-v.z),.6,2.8);
    light=tint*(.78+.22*sin(time+p.x))*(1.-smoothstep(950.,2600.,-v.z));}`,
    fragmentShader:`varying vec3 light; uniform float strength; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(light,strength*max(light.g,light.r)*(1.-smoothstep(.0,.5,d)));}`});
  return {points:new T.Points(geo,mat), uniforms, dispose(){geo.dispose();mat.dispose();}};
}
