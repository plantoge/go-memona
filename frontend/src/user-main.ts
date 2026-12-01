import { mount } from 'svelte';
import UserApp from './UserApp.svelte';
import './style.css';
import './soft-neon.css';
import './user-dashboard.css';
import { startTheme } from './lib/theme';

document.documentElement.style.colorScheme = startTheme();
document.documentElement.classList.add('motion-ready');
mount(UserApp, { target: document.getElementById('app')! });
