import { mount } from 'svelte';
import Preview from './DocumentPreview.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
document.documentElement.dataset.ui = 'soft-neon';
mount(Preview, { target: document.getElementById('app')! });
