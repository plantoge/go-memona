import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// Reuse the pinned mockup distributions. Phaser's startup textures and blend
// probes must be same-origin PNGs under Memona's img-src 'self' policy.
export function rootsAssets(): Plugin {
  const files = new Map<string, Buffer | string>();
  const read = (name: string) => readFileSync(new URL(`../docs/mockups/motion-assets/${name}`, import.meta.url), 'utf8');
  const png = (name: string, data: string) => {
    const path = `assets/roots-${name}.png`;
    files.set(path, Buffer.from(data, 'base64'));
    return JSON.stringify('/' + path);
  };
  const source = read('phaser-4.3.0-arcade.min.js');
  const prefixes = [...source.matchAll(/data:image\/png;base64,([^"]+)/g)].map(m => m[1]);
  const suffix = source.match(/supportNewBlendModes=\(s="[^"]+",r="([^"]+)"/)?.[1];
  if (prefixes.length !== 3 || !suffix) throw Error('Unknown Phaser image format');
  const phaser = source.replace(/"images\.(default|missing)",m\+"([^"]+)"/g,
    (_, name, tail) => `"images.${name}",${png(name,prefixes[0]+tail)}`)
    .replace(`"data:image/png;base64,${prefixes[1]}"`,png('white', prefixes[1]))
    .replace(/\.src=s\+"([^"]+)"\+r/g, (_, mid, offset) => `.src=${png(offset,prefixes[2]+mid+suffix)}`);
  if (files.size !== 5) throw Error('Missing Phaser textures');
  files.set('assets/roots-4.3.0.js', phaser);
  files.set('assets/motion-12.23.24.js', read('motion-12.23.24.js'));
  files.set('assets/roots-licenses.txt', read('phaser-LICENSE.md')+'\n'+read('motion-LICENSE.md'));
  return {
    name: 'roots-assets',
    generateBundle() {
      for (const [fileName, source] of files) this.emitFile({type:'asset',fileName,source});
    },
    configureServer(server) {
      server.middlewares.use((req,res,next) => {
        const path = req.url?.slice(1) || '';
        const body = files.get(path);
        if (!body) return next();
        res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':path.endsWith('.png')?'image/png':'text/plain');
        res.end(body);
      });
    }
  };
}
