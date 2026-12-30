import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { rootsAssets } from './roots-assets.ts';

export default defineConfig({
  appType: 'mpa',
  plugins: [
    svelte(),
    rootsAssets(),
    {
      name: 'memona-offline-version',
      apply: 'build',
      generateBundle() {
        const files = ['sw.js', 'offline.html', 'pwa/offline.css', 'pwa/offline.js', 'pwa/icon-192.png'];
        const hash = createHash('sha256');
        for (const file of files) hash.update(readFileSync(new URL(`./public/${file}`, import.meta.url)));
        const source = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8').replace('__MEMONA_OFFLINE_VERSION__', hash.digest('hex').slice(0, 16));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
    },
    {
      name: 'memona-dev-routes',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
          if (pathname === '/workspace' || pathname === '/workspace/') {
            req.url = '/workspace.html';
          } else if (/^\/(?:admin|user)(?:[/.]|$)/.test(pathname) || pathname === '/workspace.html') {
            res.statusCode = 404;
            res.end('404 page not found\n');
            return;
          }
          next();
        });
      },
    },
  ],
  build: {
    outDir: '../internal/webui/dist',
    // The embedded dist is a generated release. Remove stale hashed chunks
    // before each build so old frontend bundles do not accumulate in Git.
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        workspace: fileURLToPath(new URL('./workspace.html', import.meta.url)),
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8765',
        changeOrigin: true,
        // Only this loopback dev proxy rewrites Origin to its fixed upstream.
        // Go still enforces Host/Origin/CSRF. Do not expose Vite publicly.
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq, req) => {
            if (req.headers.origin === 'http://127.0.0.1:5173') proxyReq.setHeader('Origin', 'http://127.0.0.1:8765');
          });
        },
      },
    },
  },
});
