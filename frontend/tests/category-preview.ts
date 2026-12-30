// Synthetic component preview: no server, account, network mutation or live notes.
import { mount } from 'svelte';
import Categories from '../src/lib/components/Categories.svelte';
import '../src/style.css';
import '../src/soft-neon.css';
mount(Categories, { target: document.getElementById('app')!, props: {
  categories: [{id:'hub',name:'hub'}, {id:'docs',name:'Dokumentasi'}], busy:false, open:true,
  onchange: async () => true,
}});
