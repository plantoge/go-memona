import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

const app = readFileSync(new URL('../src/UserApp.svelte', import.meta.url), 'utf8');
const login = app.split("{:else if session === 'out'}")[1].split('{:else}')[0];

test('workspace login stays compact with only sign-in essentials', () => {
  assert.match(login, /<h1 id="login-title">Masuk<\/h1>/);
  assert.match(login, /href="\/auth\/google\/start">Masuk dengan Google/);
  assert.match(login, /href="\/">Masuk sebagai administrator/);
  assert.match(login, /<PwaControls \/>/);
  assert.match(login, /<ThemeControls/);
  assert.doesNotMatch(login, /login-features|Pengetahuan Anda|Simpan ide|Jika login Google/);
  assert.equal(compile(app, { filename: 'UserApp.svelte', generate: 'client' }).warnings.length, 0);
});

test('login keeps actionable errors and session-expiry feedback, not logout noise', () => {
  assert.match(login, /\{#if error\}<p class="inline-error" role="alert">\{error\}/);
  assert.match(login, /\{#if message\}<p class="notice" role="status">\{message\}/);
  assert.match(app, /Sesi berakhir\. Silakan masuk kembali\./);
  assert.doesNotMatch(app, /Anda sudah keluar\./);
  assert.match(app, /await api\.request\('\/api\/user\/logout', 'POST', \{\}\); clearSession\(\)/);
});
