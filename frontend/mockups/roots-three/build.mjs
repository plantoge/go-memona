// Run from the repository root: node frontend/mockups/roots-three/build.mjs
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {svelte} from '@sveltejs/vite-plugin-svelte';

const root = new URL('../../',import.meta.url);
const result = await build({
  root:fileURLToPath(root),configFile:false,publicDir:false,plugins:[svelte()],
  build:{write:false,lib:{entry:'mockups/roots-three/main.ts',name:'MemonaDemo',formats:['iife'],fileName:'preview'},
    rolldownOptions:{output:{codeSplitting:false}}},
});
const files = [result].flat().flatMap(r=>r.output);
const js = files.find(f=>f.type==='chunk').code;
const css = files.find(f=>f.fileName.endsWith('.css')).source;
if(files.length!==2 || /<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Unexpected preview assets');
const licenses = await Promise.all(['three/LICENSE','svelte/LICENSE.md','jquery/LICENSE.txt','jstree/LICENSE-MIT',
  '../../docs/mockups/soft-pine-assets/OFL.txt'].map(path=>readFile(new URL('node_modules/'+path,root),'utf8')));
const html = `<!doctype html>
<html lang="id" data-dashboard="admin" data-ui="soft-neon" data-theme="dark">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Memona — Memory Roots · Three.js</title>
<style>${css}</style>
<body><div id="app"></div><script>${js}</script>
<template>${licenses.join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')}</template></body></html>`;
await writeFile(new URL('../docs/mockups/memona-roots-three.html',root),html);
