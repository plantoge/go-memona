(() => {
  const $ = selector => document.querySelector(selector);
  const stage=$('#stage'), nodes=$('#nodes'), spirit=$('#spirit'), pager=$('#pager');
  const library=$('#library'), find=$('#find'), editor=$('#editor');
  const heading=$('#heading'), body=$('#bodyText'), kind=$('#kind');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const palette={Hub:'#77f6cc', Proyek:'#e6a3ff', Ide:'#ffca75', Pribadi:'#77eeff'};
  const notes=[
    {type:0,kind:'Hub',title:'Jurnal pagi',body:'Pagi ini air surut. Di pasir ada jejak burung kecil dan satu kerang berwarna ungu.\n\nHal yang ingin kuingat: sisakan waktu untuk berjalan pelan.'},
    {type:1,kind:'Ide',title:'Kota bawah laut',body:'Bagaimana jika jalanan kota mengikuti arus, dan sekawanan ikan menjadi penunjuk arah?\n\nGambar pasar malam di antara terumbu karang.'},
    {type:2,kind:'Proyek',title:'Peta pesisir',body:'Susun rute perjalanan tim ke pesisir utara.\n\nJumat: cek jadwal kereta.\nSabtu: singgah di kampung nelayan.\nMinggu: kembali sebelum sore.'},
    {type:3,kind:'Pribadi',title:'Mimpi biru',body:'Aku mengapung di ruang gelap, ditemani ubur-ubur kecil. Setiap kali tentakelnya menyala, aku teringat tempat yang pernah kukunjungi.'},
    {type:4,kind:'Hub',title:'Kebun kecil',body:'Bunga pertama di balkon akhirnya mekar. Besok pindahkan pot kemangi ke tempat yang lebih terang.'},
    {type:5,kind:'Ide',title:'Surat kecil',body:'Buat kapsul waktu berisi sebuah foto, satu cerita pendek, dan pertanyaan yang ingin kujawab tahun depan.'},
    {type:6,kind:'Proyek',title:'Ekspedisi pagi',body:'Siapkan kamera, air minum, dan buku sketsa. Ambil tiga gambar dari sudut yang sama saat matahari terbit.'},
    {type:7,kind:'Pribadi',title:'Koleksi batu',body:'Batu bening bergaris biru muda dari tepi sungai. Simpan bersama gambar tempat menemukannya.'}
  ];
  let scene,paused=reduced.matches,filter='Semua',page=0,pages=1,editing,fromList=false,timer;
  function animate(el,frames,opts={}) {
    if (!paused && !reduced.matches && window.Motion) {
      Motion.animate(el,frames,{duration:.36,ease:[.19,.89,.22,1],...opts});
    }
  }
  function toast(message) {
    const output=$('output');
    clearTimeout(timer);
    output.textContent=message;
    output.hidden=false;
    animate(output,{opacity:[0,1],y:[8,0]});
    timer=setTimeout(()=>{output.hidden=true;},2300);
  }

  function motion() {
    const btn=$('#toggle');
    const label=paused?'Putar animasi':'Jeda animasi';
    btn.title=label;
    btn.setAttribute('aria-label',label);
    btn.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    scene?.pause(paused || document.hidden);
  }
  $('#toggle').onclick=()=>{paused=!paused;motion();};
  reduced.onchange=()=>{paused=reduced.matches;motion();};
  document.addEventListener('visibilitychange',motion);
  $('main').onpointermove=e=>{
    if (scene && !paused) scene.pointer={x:e.clientX/innerWidth-.5,y:e.clientY/innerHeight-.5};
  };
  spirit.onpointerenter=spirit.onfocus=()=>{scene.hover=-2;};
  spirit.onpointerleave=spirit.onblur=()=>{scene.hover=-1;};
  spirit.onclick=()=>{
    if (paused) toast('Putar animasi untuk mengirim gelombang cahaya.');
    else scene.pulse();
  };

  const tabs = ['Semua',...Object.keys(palette)].map(name=>{
    const button=document.createElement('button');
    button.dataset.kind=name;
    if(name!=='Semua') {
      button.style.setProperty('--tone',palette[name]);
      button.append(document.createElement('i'));
      kind.add(new Option(name,name));
    }
    button.append(name);
    button.onclick=()=>{
      if(filter===name) { scene?.pulse();return; }
      filter=name;page=0;render();
      animate(button,{scale:[.91,1]});
    };
    $('#groups').append(button);
    return button;
  });

  let perPage=8;
  function render(enter=true) {
    const result=notes.filter(n=>filter==='Semua' || n.kind===filter);
    tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.kind===filter)));
    if(!scene) return;
    const w=stage.clientWidth,h=stage.clientHeight;
    const capacity=(w<500 && h<560) || (w<=620 && h>w && h<610 && result.length>8) ? 4 : 8;
    page=Math.floor(page*perPage/capacity);
    perPage=capacity;
    pages=Math.max(1,Math.ceil(result.length/perPage));
    page=Math.min(page,pages-1);
    pager.hidden=pages<2;
    $('#pager span').textContent=`${page+1} / ${pages}`;
    const notesHere=result.slice(page*perPage,(page+1)*perPage);
    const top=$('header').offsetHeight+(h<=540 ? 4 : 12);
    const bottom=Math.min($('#groups').offsetTop,pager.hidden ? h : pager.offsetTop)-(h<=540 ? 4 : 10);
    const layout=neuralLayout(w,h,notesHere.length,top,bottom);
    const focused=nodes.contains(document.activeElement) ? document.activeElement.note : null;
    nodes.replaceChildren();
    const items=notesHere.map((note,i)=>{
      const p=layout.leaves[i],tone=palette[note.kind];
      const button=document.createElement('button');
      button.className='orb';
      button.note=note;
      button.style.width=button.style.height=`${Math.max(44,p.size*.8)}px`;
      button.style.setProperty('--label',p.label+'px');
      button.style.setProperty('--tone',tone);
      button.innerHTML='<span class="name"><i></i><b></b></span>';
      button.querySelector('b').textContent=note.title;
      button.title=note.title+' · '+note.kind;
      button.setAttribute('aria-label',`${note.title}, ${note.kind}`);
      button.onpointerenter=button.onfocus=()=>{scene.hover=i;};
      button.onpointerleave=button.onblur=()=>{scene.hover=-1;};
      button.onclick=()=>edit(note,button,i);
      nodes.append(button);
      return {note,button,tone};
    });
    scene.display(layout,items,enter);
    if(focused) (items.find(item=>item.note===focused)?.button ?? nodes.firstElementChild)?.focus({preventScroll:true});
    if(enter && items.length && window.Motion) {
      animate([...nodes.querySelectorAll('.name')],{opacity:[0,1],y:[9,0]},{delay:Motion.stagger(.045,{startDelay:.12})});
    }
    $('#empty').hidden=items.length>0;
  }
  $('#prev').onclick=()=>{page=(page+pages-1)%pages;render();};
  $('#more').onclick=()=>{page=(page+1)%pages;render();};
  new ResizeObserver(()=>{
    if(scene && (scene.w!==stage.clientWidth || scene.h!==stage.clientHeight)) render(false);
  }).observe(stage);

  function thumbnail(canvas,note) {
    const context=canvas.getContext('2d');
    const image=Ocean.bubble(note.type,palette[note.kind]);
    context.clearRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
  }
  function search() {
    const q=find.value.trim().toLowerCase();
    const matches=notes.filter(n=>`${n.title} ${n.body} ${n.kind}`.toLowerCase().includes(q));
    const results=$('#results');
    results.replaceChildren();
    for(const note of matches) {
      const b=document.createElement('button');
      b.innerHTML='<canvas width="96" height="96" aria-hidden="true"></canvas><span><small></small></span>';
      b.style.setProperty('--tone',palette[note.kind]);
      b.querySelector('span').prepend(note.title);
      b.querySelector('small').textContent=note.kind;
      thumbnail(b.firstChild,note);
      b.onclick=()=>edit(note,b);
      results.append(b);
    }
    if(!matches.length) {
      const p=document.createElement('p');
      p.textContent='Tidak ada catatan yang cocok.';
      results.append(p);
    }
  }
  find.oninput=search;
  $('#searchNotes').onclick=()=>{
    find.value='';search();
    library.showModal();
    animate(library,{opacity:[0,1],y:[-20,0]});
  };

  function edit(note,source,index) {
    editing=note;
    fromList=library.open;
    const rect=source.getBoundingClientRect();
    if(fromList) library.close();
    $('#return').hidden=!fromList;
    heading.value=note?.title ?? '';
    body.value=note?.body ?? '';
    kind.value=note?.kind ?? 'Hub';
    kind.disabled=!note;
    kind.onchange();
    $('#issue').textContent='';
    heading.removeAttribute('aria-invalid');
    $('#editTitle').textContent=note?'Catatan · '+note.kind:'Catatan baru';
    $('#save').textContent=note?'Simpan':'Simpan ke Hub';
    if(index!==undefined) scene.focus(index);
    editor.showModal();
    const dx=(rect.x+rect.width/2-innerWidth/2)*.65,dy=(rect.y+rect.height/2-innerHeight/2)*.65;
    animate(editor,{opacity:[0,1],transform:[`translate(${dx}px,${dy}px) scale(.53)`,'translate(0,0) scale(1)']},{duration:.48});
    heading.setSelectionRange(heading.value.length,heading.value.length);
  }
  kind.onchange=()=>{
    editor.style.setProperty('--tone',palette[kind.value]);
    thumbnail($('#portrait'),{type:editing?.type ?? notes.length%8,kind:kind.value});
    if(editing) $('#editTitle').textContent='Catatan · '+kind.value;
  };
  function close() {
    editor.close();
    scene?.focus(-1);
  }
  function save() {
    if(!heading.value.trim()) {
      heading.setAttribute('aria-invalid','true');
      $('#issue').textContent='Tulis judul sebelum menyimpan.';
      heading.focus();return;
    }
    const moved=editing && editing.kind!==kind.value;
    if(editing) notes.splice(notes.indexOf(editing),1);
    notes.unshift({type:editing?.type ?? notes.length%8,title:heading.value.trim(),body:body.value,kind:kind.value});
    close();
    filter=kind.value;page=0;render();
    nodes.firstElementChild?.focus({preventScroll:true});
    toast(`${moved?'Dipindahkan ke':'Tersimpan di'} ${kind.value}`);
  }
  $('#add').onclick=e=>edit(null,e.currentTarget);
  $('#save').onclick=save;
  $('#return').onclick=()=>{close();library.showModal();};
  $('#cancel').onclick=$('#editor [data-close]').onclick=close;
  $('#library [data-close]').onclick=()=>library.close();
  editor.oncancel=e=>{e.preventDefault();close();};
  document.addEventListener('keydown',e=>{
    if(editor.open) {
      if((e.ctrlKey||e.metaKey) && e.key==='Enter') { e.preventDefault();save(); }
    } else if(!library.open && e.key==='/') {
      e.preventDefault();$('#searchNotes').click();
    }
  });
  motion();render();
  createNeuralMap(stage,spirit,Object.values(palette),map=>{
    scene=map;
    scene.paused=paused;
    render();motion();
    spirit.hidden=false;
    $('#loading').hidden=true;
  }).catch(error=>{
    console.error(error);
    $('#loading').textContent='Buka memona-neural.html di versi terbaru Chrome, Firefox, atau Edge. Catatan tersedia lewat pencarian.';
  });
})();
