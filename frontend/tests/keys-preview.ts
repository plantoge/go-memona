import { mount } from 'svelte';
import Preview from './KeysPreview.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
import '../src/user-dashboard.css';
document.documentElement.dataset.theme = 'dark';
mount(Preview, { target: document.getElementById('app')! });
