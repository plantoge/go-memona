(() => {
  const $ = selector => document.querySelector(selector);
  const grid = $('#grid'), labels = $('#islands'), stage = $('#stage'), world = $('#world');
  const search = $('#search'), finder = $('#finder'), pager = $('.pager');
  const modal = $('dialog'), heading = $('#heading'), text = $('#bodyText'), kind = $('#kind');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const inks = { Hub: '#89efce', Proyek: '#cca9ff', Ide: '#ffca85', Pribadi: '#8bcfff' };
  const notes = [
    {type:0, title:'Ritual pagi', body:'Sebelum membuka pesan, tulis tiga hal yang ingin diselesaikan hari ini.', kind:'Hub', time:'Hari ini · 08.15'},
    {type:1, title:'Kebun digital', body:'Bagaimana kalau catatan yang saling terhubung tumbuh seperti cabang pohon?', kind:'Ide', time:'Kemarin · 11.20'},
    {type:2, title:'Rapat desain Memona', body:'Mulai dari satu pertanyaan: seberapa cepat kita bisa menemukan kembali ide lama?', kind:'Proyek', time:'Kemarin · 16.30'},
    {type:3, title:'Akhir pekan di Bandung', body:'Naik kereta pagi, mampir ke toko buku kecil di Braga, lalu jalan kaki ke taman.', kind:'Pribadi', time:'24 Des · 19.05'},
    {type:4, title:'Daftar bacaan', body:'The Creative Act — Rick Rubin\n\nA Philosophy of Software Design — John Ousterhout', kind:'Hub', time:'23 Des · 12.00'},
    {type:5, title:'Eksperimen pencarian', body:'Bandingkan hasil pencarian judul dan isi dengan sepuluh pertanyaan dari tim.', kind:'Proyek', time:'22 Des · 09.40'}
  ];
  const art = notes.map(n => Landscape.island(n.type));
  const views = [...$('#views').querySelectorAll('button')];
  const output = $('output');
  let page = 0, pages = 1, filter = 'Semua', view = 'map', current, origin, scene, notification;
  let paused = reduced.matches, loading = false;

  function animate(targets, frames, options = {}) {
    if (!paused && !reduced.matches && window.Motion) {
      return Motion.animate(targets, frames, { duration:.35, ease:[.19,.85,.28,1], ...options });
    }
  }

  function toast(message) {
    clearTimeout(notification);
    output.innerHTML = '<svg aria-hidden="true"><use href="#check"/></svg>';
    output.append(message);
    output.hidden = false;
    animate(output, {opacity:[0,1],y:[14,0]}, {type:'spring',bounce:.18});
    notification = setTimeout(() => { output.hidden = true; }, 2900);
  }

  const tabs = ['Semua', ...Object.keys(inks)].map(name => {
    const btn = document.createElement('button');
    btn.dataset.kind = name;
    if (name !== 'Semua') {
      btn.style.setProperty('--ink',inks[name]);
      btn.innerHTML = '<i class="dot"></i>';
      kind.add(new Option(name,name));
    }
    btn.append(name);
    btn.onclick = () => {
      if (filter === name) return;
      filter = name;
      page = 0;
      render();
      animate(btn,{scale:[.88,1]},{type:'spring', bounce:.36});
    };
    $('#filters').append(btn);
    return btn;
  });

  function motionPreference() {
    const title = paused ? 'Putar animasi' : 'Jeda animasi';
    $('#motion').title = title;
    $('#motion').setAttribute('aria-label',title);
    $('#motion use').setAttribute('href',paused?'#play':'#pause');
    scene?.setPaused(paused);
  }
  $('#motion').onclick = () => { paused = !paused; motionPreference(); };
  reduced.onchange = () => { paused = reduced.matches; motionPreference(); };

  async function loadScene() {
    if (loading || scene) return;
    loading = true;
    try {
      // Phaser is stored inside this file to make previews independent of the base URL.
      if (!window.Phaser) {
        const binary = atob($('#phaser-bundle').textContent);
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        const script = document.createElement('script');
        script.textContent = await new Response(stream).text();
        document.head.append(script);
      }
      if (view !== 'map') { loading = false; return; }
      createArchipelago(stage, art, s => {
        scene = s;
        loading = false;
        motionPreference();
        if (view === 'map') render();
        else scene.game.loop.sleep();
      });
    } catch (error) {
      console.error(error);
      loading = false;
      showView('list');
      toast('Peta belum bisa dibuka. Catatan tersedia di Daftar.');
    }
  }

  function showView(mode) {
    view = mode;
    document.body.dataset.view = view;
    views.forEach(b => b.setAttribute('aria-pressed',b.dataset.view === mode));
    world.hidden = view !== 'map';
    $('#library').hidden = !world.hidden;
    if (world.hidden) scene?.game.loop.sleep();
    else loadScene();
    render();
  }
  views.forEach(btn => btn.onclick = () => {
    if (view !== btn.dataset.view) showView(btn.dataset.view);
  });

  function card(note) {
    const b = document.createElement('button');
    b.className = 'card';
    b.style.setProperty('--ink',inks[note.kind]);
    b.innerHTML = '<canvas width="256" height="256" aria-hidden="true"></canvas><span><span class="tag"><b></b><small></small></span><strong></strong><span class="preview"></span></span>';
    const ctx = b.firstChild.getContext('2d');
    ctx.drawImage(art[note.type],0,0,256,256);
    if (note.type === 0) ctx.drawImage(Landscape.rotor(),56,13,123,123);
    b.querySelector('b').textContent = note.kind;
    b.querySelector('small').textContent = note.time;
    b.querySelector('strong').textContent = note.title;
    b.querySelector('.preview').textContent = note.body;
    b.onclick = () => edit(note,b);
    return b;
  }

  function island(note,i) {
    const button = document.createElement('button');
    button.className = 'island';
    button.style.setProperty('--ink',inks[note.kind]);
    button.innerHTML = '<span class="name"><i class="dot"></i><b></b></span>';
    button.querySelector('b').textContent = note.title;
    button.setAttribute('aria-label',`${note.title}, ${note.kind}`);
    button.title = `${note.title} · ${note.kind}`;
    button.onpointerenter = button.onfocus = () => { scene.hovering = i; };
    button.onpointerleave = button.onblur = () => { scene.hovering = -1; };
    button.onclick = () => edit(note,button,i);
    labels.append(button);
    return {note,button};
  }

  function render(enter = true) {
    const query = search.value.trim().toLowerCase();
    const result = notes.filter(n => (filter === 'Semua' || filter === n.kind) &&
      `${n.title} ${n.body}`.toLowerCase().includes(query));
    tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.kind === filter));
    $('#result').textContent = `${result.length} catatan · ${filter}`;
    $('#empty').hidden = result.length > 0;
    if (view === 'list') {
      grid.replaceChildren(...result.map(card));
      if (enter && result.length && window.Motion) {
        animate([...grid.children], {opacity:[0,1],y:[16,0]}, {delay:Motion.stagger(.04)});
      }
      return;
    }
    if (!scene) return;
    pages = Math.max(1,Math.ceil(result.length / 6));
    page = Math.max(0,Math.min(page,pages-1));
    pager.hidden = pages < 2;
    $('.pager span').textContent = `${page+1} / ${pages}`;
    labels.replaceChildren();
    const items = result.slice(page*6,page*6+6).map(island);
    scene.display(items, {
      top: finder.hidden ? 0 : 52,
      bottom: pager.hidden || innerWidth>860 ? 0 : 48
    }, enter);
    if (items.length && enter && window.Motion) {
      animate([...labels.querySelectorAll('.name')],{y:[-12,0],opacity:[0,1]}, {delay:Motion.stagger(.05,{startDelay:.09})});
    }
  }

  function toggleFind(open) {
    finder.hidden = !open;
    $('#find').setAttribute('aria-expanded',open);
    if (open) {
      search.focus();
      animate(finder, {opacity:[0,1], y:[-8,0]}, {duration:.21});
    } else {
      search.value = '';
      $('#find').focus();
    }
    render(false);
  }
  $('#find').onclick = () => toggleFind(finder.hidden);
  $('#clear').onclick = () => toggleFind(false);
  $('#reset').onclick = () => { filter = 'Semua'; page = 0; toggleFind(false); };
  search.oninput = () => { page = 0; render(false); };
  $('#prev').onclick = () => { page = (page+pages-1)%pages; render(); };
  $('#more').onclick = () => { page = (page+1)%pages; render(); };

  function edit(note, button, index) {
    origin = button;
    current = note;
    heading.value = note?.title ?? '';
    text.value = note?.body ?? '';
    kind.value = note?.kind ?? 'Hub';
    kind.disabled = !note;
    $('#editor-title').textContent = note ? `Catatan · ${note.time}` : 'Catatan baru';
    $('#save').textContent = note ? 'Simpan' : 'Simpan ke Hub';
    $('#issue').textContent = '';
    heading.removeAttribute('aria-invalid');
    kind.onchange();
    if (index !== undefined) scene.focus(index);
    const from = button.getBoundingClientRect();
    modal.showModal();
    const dx = from.x + from.width/2 - innerWidth/2, dy = from.y + from.height/2 - innerHeight/2;
    animate(modal,{opacity:[0,1],transform:[`translate(${dx*.65}px,${dy*.65}px) scale(.62)`,'translate(0px,0px) scale(1)']},
      {duration:.46, delay: index === undefined ? 0 : .1});
    heading.setSelectionRange(heading.value.length,heading.value.length);
  }
  function dismiss() {
    if (!modal.open) return;
    modal.close();
    origin?.focus({preventScroll:true});
    if (view === 'map') scene?.focus(-1);
  }
  function save() {
    if (!heading.value.trim()) {
      $('#issue').textContent = 'Tulis judul sebelum menyimpan.';
      heading.setAttribute('aria-invalid','true');
      heading.focus();
      return;
    }
    const target = kind.value;
    const moved = current && current.kind !== target;
    if (current) notes.splice(notes.indexOf(current),1);
    notes.unshift({title:heading.value.trim(),body:text.value,kind:target,time:'Baru saja',type:current?.type ?? notes.length%6});
    dismiss();
    finder.hidden = true;
    $('#find').setAttribute('aria-expanded',false);
    search.value = '';
    filter = target;
    page = 0;
    render();
    (view === 'map'?labels:grid).firstElementChild?.focus();
    toast(`${moved ? 'Dipindahkan ke' : 'Tersimpan di'} ${target}`);
  }
  kind.onchange = () => modal.style.setProperty('--ink', inks[kind.value]);
  $('#add').onclick = e => edit(null,e.currentTarget);
  $('#cancel').onclick = $('#dismiss').onclick = dismiss;
  modal.oncancel = event => { event.preventDefault(); dismiss(); };
  $('#save').onclick = save;
  document.addEventListener('keydown', e => {
    if (modal.open) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save(); }
      return;
    }
    if (e.key === '/' && document.activeElement !== search) { e.preventDefault(); toggleFind(true); }
    if (e.key === 'Escape' && !finder.hidden) toggleFind(false);
  });
  world.addEventListener('pointermove',e=>{
    if (scene && !paused) scene.pointer = {x:e.clientX/innerWidth-.5,y:e.clientY/innerHeight-.5};
  });
  new ResizeObserver(() => {
    if (scene && !world.hidden && (scene.width !== stage.clientWidth || scene.height !== stage.clientHeight)) render(false);
  }).observe(stage);
  motionPreference();
  $('#startup').hidden = true;
  showView('map');
})();
