import * as THREE from 'three';
import { threeStage } from './three-stage';

// A rotating bundle of filaments, centered at the origin at every aspect ratio.
export function space(host, onFailure) {
  const stage = threeStage(host,onFailure);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40,1,.1,30);
  const positions = [], colors = [];
  const tau = Math.PI*2;
  for (let i=0;i<80;i++) {
    const a = i*tau/80;
    const color = new THREE.Color(i%4 ? '#56ecd9' : '#bea2ff');
    for (let j=0;j<=180;j++) {
      const t = j*tau/180;
      const radius = 1 + .26*Math.cos(3*t+a) + .13*Math.sin(2*t-a);
      const x = radius*Math.cos(t)+.17*Math.sin(a);
      const y = radius*Math.sin(t)+.17*Math.cos(a);
      const z = .4*Math.sin(3*t+a)+.21*Math.cos(t-a);
      // Duplicate internal vertices to join consecutive segments in one draw.
      for (let k=0;k<(j===0 || j===180 ? 1 : 2);k++) {
        positions.push(x,y,z);
        colors.push(color.r,color.g,color.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const material = new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.29,
    depthWrite:false,blending:THREE.AdditiveBlending});
  const field = new THREE.LineSegments(geometry,material);
  scene.add(field);
  let paused=true;
  const observer = new ResizeObserver(()=>{
    const w=host.clientWidth, h=host.clientHeight;
    if (!w || !h) { stage.pause(true); return; }
    camera.aspect=w/h;
    camera.position.z=5/Math.min(1,camera.aspect);
    camera.updateProjectionMatrix();
    stage.pause(paused);
    stage.show(w,h,time=>{
      field.rotation.set(.35*Math.cos(time*.16),.52*Math.sin(time*.12),time*.065);
      stage.renderer.render(scene,camera);
    });
  });
  observer.observe(host);
  return {
    pause(value){paused=value;stage.pause(value);},
    destroy(){observer.disconnect();geometry.dispose();material.dispose();stage.destroy();},
  };
}
