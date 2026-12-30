import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { compile } from 'svelte/compiler';

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const worker = file('public/sw.js');
function fixture() {
  const handlers = new Map<string, Function>();
  const stores = new Map<string, Map<string, Response>>();
  const requests: Request[] = [];
  let offline = false, status = 200;
  const cache = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return {
      put: async (path: string, response: Response) => { stores.get(name)!.set(path, response.clone()); },
      match: async (path: string) => stores.get(name)!.get(path)?.clone(),
    };
  };
  vm.runInNewContext(worker, {
    self: { location: { origin: 'https://memona.test' }, addEventListener: (type: string, fn: Function) => handlers.set(type, fn) },
    caches: { open: async (name: string) => cache(name), keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name) },
    Request: class extends Request { constructor(path: string, init?: RequestInit) { super(new URL(path, 'https://memona.test'), init); } },
    Response, URL, Set,
    fetch: async (request: Request) => {
      requests.push(request);
      if (offline) throw new TypeError('Network unavailable');
      return new Response(new URL(request.url).pathname === '/offline.html' ? 'PUBLIC OFFLINE' : 'NETWORK', { status });
    },
  });
  return {
    stores, requests,
    async lifecycle(type: string) { let done: Promise<unknown> | undefined; handlers.get(type)!({ waitUntil: (p: Promise<unknown>) => done = p }); await done; },
    async request(path: string, options: { mode?: string; method?: string; headers?: Record<string, string> } = {}) {
      let result: Promise<Response> | undefined;
      handlers.get('fetch')!({ request: { url: new URL(path, 'https://memona.test').href, mode: options.mode || 'cors', method: options.method || 'GET', headers: new Headers(options.headers) }, respondWith: (p: Promise<Response>) => result = p });
      return result ? await result : undefined;
    },
    offline: (value: boolean) => offline = value,
    status: (value: number) => status = value,
  };
}

test('PWA install caches only four explicit public resources without credentials', async () => {
  const f = fixture(); await f.lifecycle('install');
  assert.equal(f.stores.size, 1);
  assert.deepEqual([...f.stores.values()][0].keys().toArray().sort(), ['/offline.html', '/pwa/icon-192.png', '/pwa/offline.css', '/pwa/offline.js'].sort());
  for (const req of f.requests) { assert.equal(req.credentials, 'omit'); assert.equal(req.cache, 'no-store'); assert.equal(req.redirect, 'error'); }
  assert.doesNotMatch(worker, /self\.skipWaiting\(|clients\.claim\(/);
});

test('PWA navigations are network-only with public fallback on network failure, not HTTP errors', async () => {
  const f = fixture(); await f.lifecycle('install');
  for (const status of [200, 401, 403, 500, 503]) {
    f.status(status);
    assert.equal((await f.request('/', { mode: 'navigate' }))!.status, status);
  }
  f.offline(true);
  for (const path of ['/', '/index.html', '/workspace', '/workspace/']) assert.equal(await (await f.request(path, { mode: 'navigate' }))!.text(), 'PUBLIC OFFLINE');
  assert.equal([...f.stores.values()][0].size, 4);
});

test('PWA bypasses API, MCP, auth, private downloads, arbitrary assets, mutations and query/credential URLs', async () => {
  const f = fixture(); await f.lifecycle('install'); f.offline(true);
  for (const path of ['/api/notes', '/api/keys', '/api/user/notes', '/api/logout', '/auth/google/callback?code=private', '/mcp', '/assets/private.js', '/unknown', '/?private=value', '/workspace?workspace_id=private', 'https://other.test/']) {
    assert.equal(await f.request(path, { mode: 'navigate' }), undefined, path);
  }
  assert.equal(await f.request('/', { method: 'POST', mode: 'navigate' }), undefined);
  assert.equal(await f.request('/', { headers: { Authorization: 'Bearer synthetic' }, mode: 'navigate' }), undefined);
  assert.equal(await f.request('/', { headers: { Range: 'bytes=0-10' }, mode: 'navigate' }), undefined);
  assert.equal(await (await f.request('/pwa/offline.css'))!.text(), 'NETWORK');
});

test('PWA activation removes only its own obsolete public cache', async () => {
  const f = fixture(); await f.lifecycle('install');
  f.stores.set('memona-public-offline-obsolete', new Map());
  f.stores.set('other-application', new Map());
  await f.lifecycle('activate');
  assert.equal(f.stores.has('memona-public-offline-obsolete'), false);
  assert.equal(f.stores.has('other-application'), true);
});

test('manifest, PNGs, install UI and both entry points satisfy PWA contract', () => {
  const manifest = JSON.parse(file('public/manifest.webmanifest'));
  assert.equal(manifest.id, '/'); assert.equal(manifest.start_url, '/'); assert.equal(manifest.scope, '/'); assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(`../public${icon.src}`, import.meta.url));
    const size = Number(icon.sizes.split('x')[0]);
    assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), size); assert.equal(png.readUInt32BE(20), size);
  }
  for (const page of ['index.html','workspace.html']) {
    assert.match(file(page), /rel="manifest" href="\/manifest.webmanifest"/);
    assert.match(file(page), /apple-touch-icon/);
  }
  for (const entry of ['main.ts', 'user-main.ts']) assert.match(file(`src/${entry}`), /startPwa\(\)/);
  const controls = file('src/lib/components/PwaControls.svelte');
  assert.equal(compile(controls, { generate: 'client' }).warnings.length, 0);
  assert.match(controls, /dialog.showModal\(\)/); assert.match(controls, /opener\?\.focus\(\)/);
  assert.match(file('src/lib/pwa.ts'), /!import.meta.env.PROD \|\| !window.isSecureContext/);
  assert.match(file('src/lib/pwa.ts'), /updateViaCache: 'none'/);
});
