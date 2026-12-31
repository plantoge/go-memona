import { Color, ShaderMaterial } from 'three';

export function planktonMaterial(tint:string,opacity=1){
  return new ShaderMaterial({
    uniforms:{tint:{value:new Color(tint)},particleOpacity:{value:opacity}},
    transparent:true,
    depthWrite:false,
    vertexShader:`
      varying vec2 particleUV;
      void main(){
        particleUV = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader:`
      uniform vec3 tint;
      uniform float particleOpacity;
      varying vec2 particleUV;
      void main(){
        vec2 p = particleUV;
        p.x += p.y * 0.28;
        float r = length(p * vec2(1.45, 1.0));
        float halo = 0.34 * (1.0 - smoothstep(0.10, 0.92, r));
        float body = 1.0 - smoothstep(0.13, 0.42, r);
        float core = 1.0 - smoothstep(0.03, 0.26, length((p - vec2(-0.045, 0.09)) * vec2(1.4, 1.0)));
        gl_FragColor = vec4(mix(tint, vec3(1.0), core * 0.83), max(halo, body * 0.96) * particleOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
