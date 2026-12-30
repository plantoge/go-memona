import { mount } from 'svelte';
import CategoryHierarchyPreview from './CategoryHierarchyPreview.svelte';
import '../src/style.css';
import '../src/soft-neon.css';

mount(CategoryHierarchyPreview, { target: document.getElementById('app')! });
