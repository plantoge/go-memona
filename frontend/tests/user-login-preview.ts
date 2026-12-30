import { mount } from 'svelte';
import UserApp from '../src/UserApp.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
import '../src/user-dashboard.css';
import { startTheme } from '../src/lib/theme';

// Isolated signed-out fixture: never read sessions or send mutations to a server.
window.fetch = async () => new Response(JSON.stringify({ error: 'Unauthorized' }), {
  status: 401, headers: { 'Content-Type': 'application/json' },
});
document.documentElement.style.colorScheme = startTheme('system');
mount(UserApp, { target: document.getElementById('app')! });
