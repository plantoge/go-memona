import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

export function oceanCurrent(){
  const seeds:number[]=[];
  let seed=27;
  function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<420;i++)seeds.push(next(), next(), next());

  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(seeds,3));
  const material=new ShaderMaterial({
    uniforms:{seconds:{value:0},pixelRatio:{value:1},aspect:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds;
      uniform float pixelRatio;
      uniform float aspect;
      varying float opacity;
      varying float slope;
      void main(){
        float lane = floor(position.y * 5.0);
        float offset = fract(position.y * 5.0) - 0.5;
        float u = fract(position.x + seconds * (0.017 + 0.003 * lane));
        float x = (u - 0.5) * 1540.0;
        float bend = x * 0.005 + lane * 0.47 - seconds * 0.35;
        float y = (lane - 2.0) * 118.0 + sin(bend) * 68.0
          + sin(bend * 0.57 + lane) * 32.0 + offset * 58.0;
        float z = -185.0 + cos(bend * 0.75) * 90.0 + (position.z - 0.5) * 110.0;
        vec4 view = modelViewMatrix * vec4(x, y, z, 1.0);
        gl_Position = projectionMatrix * view;
        vec3 tangent = vec3(1.0,
          cos(bend) * 0.34 + cos(bend * 0.57 + lane) * 0.0912,
          -sin(bend * 0.75) * 0.3375);
        vec4 ahead = projectionMatrix * (view + modelViewMatrix * vec4(tangent, 0.0));
        vec2 direction = ahead.xy * gl_Position.w - gl_Position.xy * ahead.w;
        direction.x *= aspect;
        slope = atan(direction.y, abs(direction.x) + 0.000001) * (direction.x < 0.0 ? -1.0 : 1.0);
        gl_PointSize = clamp(7700.0 / max(1.0, -view.z), 3.0, 8.0) * pixelRatio;
        opacity = (0.19 + position.z * 0.28) * smoothstep(0.0, 0.12, u)
          * (1.0 - smoothstep(0.88, 1.0, u));
      }
    `,
    fragmentShader:`
      varying float opacity;
      varying float slope;
      void main(){
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(slope), s = sin(slope);
        vec2 aligned = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        float falloff = 1.0 - smoothstep(0.0, 0.49, length(aligned * vec2(1.0, 2.65)));
        gl_FragColor = vec4(0.09, 0.53, 0.49, opacity * falloff);
        #include <colorspace_fragment>
      }
    `,
  });
  const points=new Points(geometry,material);
  points.frustumCulled=false;
  points.renderOrder=-1;
  points.visible=false;
  return points;
}
