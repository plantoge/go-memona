import * as THREE from 'three';
import { paintRoots, type Branch, type Layout, type Leaf } from './roots.js';
import { threeStage } from './three-stage';

export interface ThreeRootsScene {
  pause(value: boolean): void;
  show(layout: Layout, focus?: Branch, selected?: Leaf): void;
  destroy(): void;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const glow = c.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#fff');
  glow.addColorStop(.14,'#fff');
  glow.addColorStop(.3,'#ffffff72');
  glow.addColorStop(1,'#ffffff00');
  c.fillStyle = glow;
  c.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(canvas);
}

export function createThreeRoots(host: HTMLElement, onFailure: () => void): ThreeRootsScene {
  const glow = glowTexture();
  const stage = threeStage(host, onFailure);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0,1,1,0,1,200);
  camera.position.z = 100;
  const light = new THREE.DirectionalLight(0xfffaff, 2.2);
  light.position.set(-3,5,4);
  scene.add(light, new THREE.AmbientLight(0xddefff, .68));

  // Reuse one sphere mesh for all notes and one point cloud for moving signals.
  const sphere = new THREE.SphereGeometry(1,24,16);
  const glass = new THREE.MeshPhongMaterial({specular:0xffffff, shininess:36});
  const sparks = new THREE.PointsMaterial({map:glow, transparent:true, depthWrite:false,
    blending:THREE.AdditiveBlending, sizeAttenuation:false, vertexColors:true});
  const fibers = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({transparent:true, depthWrite:false}));
  fibers.position.z = -30;
  scene.add(fibers);
  let beads: THREE.InstancedMesh | undefined;
  let pulses: THREE.Points | undefined;
  function clearLayout() {
    fibers.material.map?.dispose();
    if (beads) { scene.remove(beads); beads.dispose(); }
    if (pulses) { scene.remove(pulses); pulses.geometry.dispose(); }
  }

  return {
    pause:stage.pause,
    show(layout, focus, selected) {
      const {w,h} = layout;
      const {canvas, paths, nodes, scale} = paintRoots(layout,focus,selected);
      clearLayout();
      camera.right = w;
      camera.top = h;
      camera.updateProjectionMatrix();
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      fibers.material.map = texture;
      fibers.scale.set(w,h,1);
      fibers.position.set(w/2,h/2,-30);

      const mesh = new THREE.InstancedMesh(sphere,glass,nodes.length);
      const transform = new THREE.Matrix4();
      nodes.forEach(({p,r,tone},i) => {
        mesh.setMatrixAt(i,transform.makeScale(r,r,r).setPosition(p.x,h-p.y,0));
        mesh.setColorAt(i,new THREE.Color(tone));
      });
      beads = mesh;
      scene.add(mesh);

      const points = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(paths.length*9),3).setUsage(THREE.DynamicDrawUsage);
      const colors = new THREE.BufferAttribute(new Float32Array(paths.length*9),3);
      points.setAttribute('position',positions);
      points.setAttribute('color',colors);
      sparks.size = 19*scale;
      pulses = new THREE.Points(points,sparks);
      pulses.frustumCulled = false;
      scene.add(pulses);
      const routes = paths.map(({curve,tone,group,note},i) => {
        const v = (k:number) => new THREE.Vector3(curve[k],h-curve[k+1],1);
        const path = new THREE.CubicBezierCurve3(v(0),v(2),v(4),v(6));
        const color = new THREE.Color(tone);
        if (focus && focus !== group) color.multiplyScalar(.42);
        for (let j=0;j<3;j++) {
          colors.setXYZ(3*i+j,color.r,color.g,color.b);
          color.multiplyScalar(.36);
        }
        const delay = note ? 1.52 + (group.notes.indexOf(note)%5)*.16 : 0;
        return {path, offset:group.id*.91-delay, duration:note ? 1.45 : 1.58, step:3/Math.max(1,path.getLength())};
      });
      const p = new THREE.Vector3();
      stage.show(w,h,time => {
        for (let i=0;i<routes.length;i++) {
          const {path,offset,duration,step} = routes[i];
          const head = ((time+offset+4)%4)/duration;
          for (let j=0;j<3;j++) {
            const t = head-j*step;
            if (t>=0 && t<=1) path.getPointAt(t,p);
            else p.set(-50,-50,0);
            positions.setXYZ(i*3+j,p.x,p.y,p.z);
          }
        }
        positions.needsUpdate = true;
        stage.renderer.render(scene,camera);
      });
    },
    destroy() {
      clearLayout();
      fibers.geometry.dispose(); fibers.material.dispose();
      sphere.dispose(); glass.dispose(); sparks.dispose(); glow.dispose();
      stage.destroy();
    },
  };
}
