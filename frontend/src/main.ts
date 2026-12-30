import { mount } from 'svelte';
import App from './App.svelte';
import './style.css';
import './soft-neon.css';
import './space.css';
import './buttons.css';
import { startTheme } from './lib/theme';
import { startPwa } from './lib/pwa';

// Apply the saved theme before the first render; admin defaults to dark.
document.documentElement.style.colorScheme = startTheme('dark');
document.documentElement.classList.add('motion-ready');
startPwa();
mount(App, { target: document.getElementById('app')! });
