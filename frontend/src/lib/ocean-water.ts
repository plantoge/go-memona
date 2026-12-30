import * as T from 'three';

// A small periodic noise tile, shared across camera moves and graph searches.
// Hardware filtering keeps distant ripples soft without extra render targets.
const side = 128;
const noise = new Uint8Array(side * side);
let seed = 139;
for (let i = 0; i < noise.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  noise[i] = seed >>> 24;
}

export function oceanWater() {
  const tile = new T.DataTexture(noise, side, side, T.RedFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;

  const uniforms = {
    tile: {value: tile}, time: {value: 0}, aspect: {value: 1},
    direction: {value: new T.Vector3()}, detail: {value: 0}
  };
  const geometry = new T.PlaneGeometry(2, 2);
  const material = new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 screenUV;
      uniform sampler2D tile;
      uniform float time, aspect, detail;
      uniform vec3 direction;
      float swell(vec2 p) { return texture2D(tile, p / 128.).r; }
      void main() {
        float depth = 1. - screenUV.y;
        float x = (screenUV.x - .37) * aspect + .10 * direction.x;
        float y = depth + .036 * direction.y;
        float t = time * .085;
        // Project a wind-rippled surface toward a vanishing point above the graph.
        float distanceToSurface = 1. / max(.09, .39 - y);
        vec2 p = vec2(x * 3., 6.) * distanceToSurface;
        float wave = swell(p + vec2(t, -t));
        float fold = swell(p * 2.7 + vec2(-t, t) + 1.7 * wave);
        float fine = swell(p * 6.5 + vec2(t, t) + 2.8 * fold);
        float crest = smoothstep(.50, .93, .38 * wave + .37 * fold + .25 * fine);
        float surface = (1. - smoothstep(.045, .30, y)) * crest * crest;
        // Angular sampling fans the light out from a single broad opening.
        float angle = (x + .16) / (.38 + y);
        float wide = swell(vec2(angle * 5. + t * .28, t * .35));
        float narrow = swell(vec2(angle * 26. - t * .33, 42. + t * .46));
        float shafts = (.68 * wide + .32 * narrow);
        float glow = 1. / (1. + 4. * x * x + 9. * y * y);
        float light = glow * (1. - smoothstep(.04, .87, depth));
        vec3 water = mix(vec3(.008,.029,.062), vec3(.012,.145,.221), (1.-depth)*(1.-depth));
        water += vec3(.005,.22,.27) * light * (.52 + shafts * shafts * 1.8);
        water += vec3(.26,.57,.53) * surface * (.12 + .88 * glow);
        water *= 1. - .24 * detail;
        gl_FragColor = vec4(water, 1.);
      }`
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return {mesh, uniforms, dispose() { geometry.dispose(); material.dispose(); tile.dispose(); }};
}
