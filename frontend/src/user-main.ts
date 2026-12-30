import { mount } from 'svelte';
import UserApp from './UserApp.svelte';
import './style.css';
import './soft-neon.css';
import './user-dashboard.css';
import './space.css';
import './buttons.css';
import { startTheme } from './lib/theme';
import { startPwa } from './lib/pwa';

document.documentElement.style.colorScheme = startTheme();
document.documentElement.classList.add('motion-ready');
startPwa();
mount(UserApp, { target: document.getElementById('app')! });
