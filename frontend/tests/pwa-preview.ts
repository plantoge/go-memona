import { mount } from 'svelte';
import Preview from './PwaPreview.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
document.documentElement.dataset.theme = 'dark';
mount(Preview, { target: document.getElementById('app')! });
