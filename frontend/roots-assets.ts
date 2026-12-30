import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// Ship the Three.js notice alongside the local renderer chunks.
export function rootsAssets(): Plugin {
  return {
    name: 'roots-assets',
    generateBundle() {
      const source = readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url));
      this.emitFile({type:'asset',fileName:'assets/roots-licenses.txt',source});
    }
  };
}
