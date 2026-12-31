import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

export function oceanCurrent(){
  const seeds:number[]=[];
  let seed=27;
  function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<12500;i++){
    const lane=(next()-.5)*2;
    seeds.push(next(),lane*(.22+.98*next())+(next()-.5)*.05,next());
  }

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
      // Match stream() in knowledge-graph.ts, in camera-independent world units.
      vec3 stream(float x, float lane, float depth){
        float y = .46*x + 34.0*sin(x*.011+lane) + lane*(110.0+52.0*cos(x*.008+lane));
        vec2 center = vec2(70.0,32.0);
        vec2 d = vec2(x,y)-center;
        float turn = 3.8*exp(-dot(d,d*vec2(1.0,1.9))/27000.0);
        float c=cos(turn), s=sin(turn);
        return vec3(center+mat2(c,s,-s,c)*d, -210.0+depth*215.0+45.0*sin(x*.005+lane));
      }
      void main(){
        float lane = position.y;
        float u = fract(position.x + seconds * (.004+.004*position.z));
        float x = (u - 0.5) * 2000.0;
        vec3 point = stream(x,lane,position.z);
        vec4 view = modelViewMatrix * vec4(point, 1.0);
        gl_Position = projectionMatrix * view;
        vec3 tangent = stream(x+1.0,lane,position.z)-point;
        vec4 ahead = projectionMatrix * (view + modelViewMatrix * vec4(tangent, 0.0));
        vec2 direction = ahead.xy * gl_Position.w - gl_Position.xy * ahead.w;
        direction.x *= aspect;
        slope = atan(direction.y, abs(direction.x) + 0.000001) * (direction.x < 0.0 ? -1.0 : 1.0);
        gl_PointSize = clamp((3500.0+position.z*4500.0) / max(1.0, -view.z), 2.0, 10.0) * pixelRatio;
        opacity = (0.10 + position.z * 0.38) * smoothstep(0.0, 0.12, u)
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
        gl_FragColor = vec4(0.008, 0.15, 0.65, opacity * falloff);
        #include <colorspace_fragment>
      }
    `,
  });
  const points=new Points(geometry,material);
  points.frustumCulled=false;
  points.renderOrder=-1;
  return points;
}
