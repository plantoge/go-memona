const notes = [
  {
    id: 'revision', title: 'Aturan revisi memori', project: 'Atlas', kind: 'Keputusan', status: 'Terverifikasi', revision: 3, date: '28 Nov',
    excerpt: 'Simpan perubahan tanpa menimpa catatan sebelumnya.',
    body: 'Setiap perubahan membuat revisi baru. Riwayat sebelumnya tetap tersimpan, sehingga tim bisa melihat apa yang berubah dan mengapa.',
    steps: ['Periksa revisi terakhir sebelum mengubah catatan.', 'Cantumkan sumber perubahan agar bisa ditinjau kembali.'],
    related: ['publication', 'source', 'archive'],
    history: ['Perjelas aturan pencantuman sumber.', 'Tambahkan checklist sebelum penyimpanan.', 'Tulis keputusan awal.'],
  },
  {
    id: 'publication', title: 'Panduan publikasi skill', project: 'Atlas', kind: 'Skill', status: 'Draf', revision: 2, date: '26 Nov',
    excerpt: 'Daftar periksa sebelum skill tersedia untuk tim.',
    body: 'Tinjau langkah penggunaan dan kejelasan pemicu skill sebelum meminta publikasi. Sertakan contoh singkat agar pembaca tahu kapan panduan ini berlaku.',
    related: ['revision', 'archive'], history: ['Tambahkan panduan menulis contoh.', 'Tulis draf awal.'],
  },
  {
    id: 'overview', title: 'Ringkasan proyek Teras', project: 'Teras', kind: 'Pengetahuan', status: 'Terverifikasi', revision: 2, date: '24 Nov',
    excerpt: 'Tujuan, istilah, dan rujukan utama proyek.',
    body: 'Teras adalah proyek fiktif untuk mencoba satu tempat penyimpanan panduan kerja dan catatan serah terima tim.',
    related: ['handoff'], history: ['Tambahkan tautan ke serah terima.', 'Buat ringkasan.'],
  },
  {
    id: 'handoff', title: 'Serah terima dokumentasi', project: 'Teras', kind: 'Handoff', status: 'Belum diverifikasi', revision: 1, date: '21 Nov',
    excerpt: 'Bagian yang sudah ditinjau dan yang masih terbuka.',
    body: 'Ringkasan sudah ditinjau. Langkah berikutnya adalah membaca ulang daftar keputusan dan merapikan rujukan yang belum memiliki sumber.',
    related: ['overview'], history: ['Catat serah terima.'],
  },
  {
    id: 'source', title: 'Pedoman mencatat sumber', project: 'Atlas', kind: 'Pengetahuan', status: 'Terverifikasi', revision: 1, date: '18 Nov',
    excerpt: 'Cara menulis rujukan yang bisa ditinjau kembali.',
    body: 'Gunakan nama dokumen dan tanggal bila tersedia. Catat alasan bila rujukan masih perlu diperiksa.',
    related: ['revision'], history: ['Tulis pedoman.'],
  },
  {
    id: 'archive', title: 'Arsip keputusan November', project: 'Atlas', kind: 'Fakta', status: 'Terverifikasi', revision: 1, date: '14 Nov',
    excerpt: 'Rujukan keputusan yang dibahas bulan ini.',
    body: 'Arsip contoh ini mengumpulkan rujukan keputusan untuk melihat hubungan antara catatan di proyek Atlas.',
    related: ['revision', 'publication'], history: ['Tambahkan arsip bulan November.'],
  },
];

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const root = document.documentElement;
const darkSystem = matchMedia('(prefers-color-scheme: dark)');
const narrow = matchMedia('(max-width: 640px)');
const wide = matchMedia('(min-width: 851px)');
const editorial = root.dataset.layout === 'editorial';
const constellation = root.dataset.layout === 'constellation';
const standaloneReader = () => narrow.matches || (editorial && wide.matches);
const modes = ['system', 'light', 'dark'];
const modeLabels = {system: 'sistem', light: 'terang', dark: 'gelap'};
const views = ['notes', 'skills', 'graph'];
const search = $('#search');
const project = $('#project');
const readerTabs = $$('.reader-tabs button');
const noteList = $('#note-list');
const editor = $('#editor');
let view = 'notes';
let kind = '';
let selection = 'revision';
let section = 'body';
let listScroll = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function icon(name, extra = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `icon ${extra}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function setTheme(mode, persist = false) {
  const theme = mode === 'system' ? (darkSystem.matches ? 'dark' : 'light') : mode;
  root.dataset.mode = mode;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  $('.themes').style.setProperty('--theme-index', modes.indexOf(mode));
  $$('[data-theme-choice]').forEach(button => button.setAttribute('aria-pressed', button.dataset.themeChoice === mode));
  const cycle = $('#cycle-theme');
  const label = `Tema: ${modeLabels[mode]}. Ganti ke ${modeLabels[nextTheme(mode)]}.`;
  cycle.setAttribute('aria-label', label);
  cycle.title = label;
  cycle.querySelector('use').setAttribute('href', {system: '#i-system', light: '#i-sun', dark: '#i-moon'}[mode]);
  if (persist) {
    try { localStorage.setItem(root.dataset.themeKey, mode); } catch {}
  }
}

function nextTheme(mode) { return modes[(modes.indexOf(mode) + 1) % modes.length]; }

function dot() {
  const divider = element('span', '\u00b7', 'dot');
  divider.setAttribute('aria-hidden', 'true');
  return divider;
}

function noteButton(note) {
  const button = element('button', '', 'note-row');
  button.type = 'button';
  button.dataset.noteId = note.id;
  if (note.id === selection && !(editorial && wide.matches)) button.setAttribute('aria-current', 'true');
  const meta = element('span', '', 'note-meta');
  meta.append(element('span', note.project), dot(), element('span', note.kind, 'kind'), dot(), element('span', note.date));
  button.append(element('strong', note.title, 'note-title'), element('span', note.excerpt, 'note-excerpt'), meta, icon('arrow', 'note-arrow'));
  return button;
}

function linkedNotes(note) {
  return (note.related || []).map(id => notes.find(item => item.id === id)).filter(Boolean);
}

function relatedButton(note) {
  const button = element('button', '', 'related');
  button.type = 'button';
  button.dataset.openNote = note.id;
  button.append(icon(note.kind === 'Skill' ? 'skill' : 'notes'), element('span', note.title), icon('arrow'));
  return button;
}

function svgNode(tag, attributes, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  if (text) node.textContent = text;
  return node;
}

function renderContext(note) {
  const panel = $('#context-panel');
  panel.hidden = !note;
  if (!note) return;
  const links = linkedNotes(note);
  const center = {x: 140, y: 98};
  const points = links.map((_, index) => {
    const angle = -Math.PI / 2 + index * 2 * Math.PI / links.length;
    return {x: Math.round(center.x + Math.cos(angle) * 96), y: Math.round(center.y + Math.sin(angle) * 66)};
  });
  $('#context-count').textContent = `${links.length} relasi`;
  $('#context-map-title').textContent = links.length
    ? `${note.title} terhubung dengan ${links.map(link => link.title).join(', ')}.`
    : `${note.title} belum memiliki relasi.`;
  $('#context-map-body').replaceChildren(
    ...points.map(point => svgNode('line', {class: 'context-wire', x1: center.x, y1: center.y, x2: point.x, y2: point.y})),
    svgNode('circle', {class: 'context-halo', cx: center.x, cy: center.y, r: 30}),
    svgNode('circle', {class: 'context-core', cx: center.x, cy: center.y, r: 17}),
    ...points.flatMap((point, index) => [
      svgNode('circle', {class: `context-node${links[index].project === note.project ? '' : ' other-project'}`, cx: point.x, cy: point.y, r: 13}),
      svgNode('text', {class: 'context-number', x: point.x, y: point.y + 4.5, 'text-anchor': 'middle'}, String(index + 1)),
    ]),
  );
  $('#context-links').replaceChildren(...(links.length ? links.map((link, index) => {
    const button = relatedButton(link);
    button.firstChild.replaceWith(element('span', String(index + 1), 'context-index'));
    return button;
  }) : [element('p', 'Belum ada memori terhubung.', 'muted')]));
  $('#context-history').replaceChildren(...note.history.slice(0, 3).map((change, index) => {
    const entry = element('li');
    entry.append(element('strong', `Revisi ${note.revision - index}`), element('span', change));
    return entry;
  }));
}

function renderReader(note) {
  if (constellation) renderContext(note);
  $('#reader-content').hidden = !note;
  $('#reader-empty').hidden = !!note;
  if (!note) return;
  $('#reader-title').textContent = note.title;
  $('#reader-project').textContent = note.project;
  $('#reader-kind').textContent = note.kind;
  const status = element('span', note.status, 'status');
  if (note.status === 'Terverifikasi') {
    status.classList.add('verified');
    status.prepend(icon('check'));
  } else if (note.status === 'Draf') status.classList.add('draft');
  $('#reader-meta').replaceChildren(status, dot(), element('span', `Revisi ${note.revision}`), dot(), element('span', note.date));
  $('.reader-tabs').style.setProperty('--tab-index', readerTabs.findIndex(button => button.dataset.section === section));
  readerTabs.forEach(button => button.setAttribute('aria-pressed', button.dataset.section === section));

  const panel = $('#reader-panel');
  panel.replaceChildren();
  if (section === 'history') {
    const list = element('ol', '', 'history-list');
    note.history.forEach((change, index) => {
      const entry = element('li');
      entry.append(element('strong', `Revisi ${note.revision - index}`), element('span', change));
      list.append(entry);
    });
    panel.append(element('h3', 'Riwayat revisi'), list);
  } else if (section === 'relations') {
    const links = linkedNotes(note);
    panel.append(element('h3', 'Memori terhubung'));
    if (links.length) panel.append(...links.map(relatedButton));
    else panel.append(element('p', 'Belum ada memori terhubung.'));
  } else {
    panel.append(element('p', note.body));
    if (note.steps) {
      const list = element('ol');
      list.append(...note.steps.map(step => element('li', step)));
      panel.append(element('h3', 'Sebelum menyimpan'), list);
    }
    const link = linkedNotes(note)[0];
    if (link) panel.append(element('h3', 'Baca juga', 'related-label'), relatedButton(link));
  }
}

function renderCollection() {
  const base = view === 'skills' ? notes.filter(note => note.kind === 'Skill') : notes;
  const query = search.value.trim().toLocaleLowerCase('id');
  const visible = base.filter(note =>
    (!kind || note.kind === kind) && (!project.value || note.project === project.value) &&
    `${note.title} ${note.body} ${note.excerpt}`.toLocaleLowerCase('id').includes(query));
  if (!visible.some(note => note.id === selection)) {
    selection = visible[0]?.id || '';
    section = 'body';
  }
  $('#page-summary').textContent = `${base.length} ${view === 'skills' ? 'skill' : 'memori'} di ${new Set(base.map(note => note.project)).size} proyek`;
  $('#result-count').textContent = `${visible.length} hasil`;
  noteList.replaceChildren(...(visible.length ? visible.map(noteButton) : [element('p', 'Tidak ada hasil. Coba ubah kata kunci atau filter.', 'empty')]));
  renderReader(visible.find(note => note.id === selection));
}

function changeView(next, focus = true) {
  view = next;
  kind = '';
  search.value = '';
  project.value = '';
  document.body.classList.remove('reading');
  $('#collection').hidden = view === 'graph';
  $('#graph-view').hidden = view !== 'graph';
  $('#open-editor').hidden = view !== 'notes';
  $('.filters').hidden = view === 'skills';
  $('#page-title').textContent = {notes: 'Semua memori', skills: 'Pustaka skill', graph: 'Knowledge Graph'}[view];
  $('#breadcrumb').textContent = {notes: 'Memori', skills: 'Skill', graph: 'Graf'}[view];
  $('#results-title').textContent = view === 'skills' ? 'Daftar skill' : 'Daftar memori';
  $$('.side-nav, .bottom-nav').forEach(nav => nav.style.setProperty('--nav-index', views.indexOf(view)));
  $$('[data-view]').forEach(button => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $$('[data-kind]').forEach(button => button.setAttribute('aria-pressed', button.dataset.kind === kind));
  section = 'body';
  if (view === 'graph') $('#page-summary').textContent = '6 memori dan 5 relasi contoh';
  else renderCollection();
  if (focus) {
    window.scrollTo(0, 0);
    $('#page-title').focus({preventScroll: true});
  }
}

function openNote(id, fromList) {
  const separate = standaloneReader();
  if (separate && !document.body.classList.contains('reading')) listScroll = window.scrollY;
  if (!fromList) {
    selection = id;
    changeView('notes', false);
  }
  selection = id;
  section = 'body';
  $$('.note-row').forEach(button => {
    if (button.dataset.noteId === id && !(editorial && wide.matches)) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  const note = notes.find(item => item.id === id);
  if (!note) return;
  renderReader(note);
  if (separate) {
    document.body.classList.add('reading');
    window.scrollTo(0, 0);
    $('#reader-title').focus({preventScroll: true});
  } else if (!fromList) {
    $('#reader-title').focus();
  }
}

function backToList() {
  document.body.classList.remove('reading');
  window.scrollTo(0, listScroll);
  ($$('.note-row').find(button => button.dataset.noteId === selection) || search).focus({preventScroll: true});
}

setTheme(root.dataset.mode || 'system');
darkSystem.addEventListener('change', () => { if (root.dataset.mode === 'system') setTheme('system'); });
$$('[data-theme-choice]').forEach(button => button.addEventListener('click', () => setTheme(button.dataset.themeChoice, true)));
$('#cycle-theme').addEventListener('click', () => setTheme(nextTheme(root.dataset.mode), true));
$$('[data-view]').forEach(button => button.addEventListener('click', () => changeView(button.dataset.view)));
$$('[data-kind]').forEach(button => button.addEventListener('click', () => {
  kind = button.dataset.kind;
  $$('[data-kind]').forEach(choice => choice.setAttribute('aria-pressed', choice.dataset.kind === kind));
  renderCollection();
}));

search.addEventListener('input', renderCollection);
project.addEventListener('change', renderCollection);
readerTabs.forEach(button => button.addEventListener('click', () => {
  section = button.dataset.section;
  renderReader(notes.find(note => note.id === selection));
}));
$('#back-to-list').addEventListener('click', backToList);
$('#graph-links').append(...linkedNotes(notes[0]).map(relatedButton));
document.addEventListener('click', event => {
  const listItem = event.target.closest('[data-note-id]');
  const link = event.target.closest('[data-open-note]');
  if (listItem) openNote(listItem.dataset.noteId, true);
  else if (link) openNote(link.dataset.openNote, false);
});

$('#open-more').addEventListener('click', () => $('#more').showModal());
$('#open-editor').addEventListener('click', () => editor.showModal());
$('#draft-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const title = data.get('title').trim();
  const body = data.get('body').trim();
  if (!title || !body) return;
  const id = `demo-${notes.length}`;
  notes.unshift({id, title, body, excerpt: body, project: 'Atlas', kind: 'Pengetahuan', status: 'Belum diverifikasi', date: 'Baru saja', revision: 1, history: ['Buat memori simulasi.']});
  event.currentTarget.reset();
  editor.close();
  openNote(id, false);
});

if (constellation) $$('.side-nav :is(button, .unavailable)').forEach(item => { item.title = item.textContent.trim(); });
if (editorial) {
  const actions = $('.top-actions');
  const placeActions = () => $(wide.matches ? '.editorial-actions' : '.topbar').append(actions);
  placeActions();
  wide.addEventListener('change', placeActions);
}
window.addEventListener('scroll', () => $$('.topbar, .sidebar').forEach(header => header.classList.toggle('is-scrolled', window.scrollY > 8)), {passive: true});
const preview = new URLSearchParams(location.search);
changeView(views.includes(preview.get('view')) ? preview.get('view') : 'notes', false);
if (preview.get('detail') === '1' && view === 'notes') openNote('revision', true);
