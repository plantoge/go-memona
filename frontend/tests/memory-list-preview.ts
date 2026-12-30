import { mount } from 'svelte';
import MemoryListPreview from './MemoryListPreview.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
document.documentElement.dataset.ui = 'soft-neon';
mount(MemoryListPreview, {target: document.getElementById('app')!});
