<script lang="ts">
  import MemoryRoots from '../../src/lib/components/MemoryRoots.svelte';
  import MemoryModal from '../../src/lib/components/MemoryModal.svelte';
  import Icon from '../../src/lib/components/Icon.svelte';
  import type { Category, ChangeCategory, Note } from '../../src/lib/types';
  import '../../src/style.css';
  import '../../src/soft-neon.css';
  import '../../src/space.css';

  let categories = $state<Category[]>(['Arsitektur','Konteks AI','Keputusan','Antarmuka','Hub'].map((name,i)=>({id:i===4?'hub':`c${i}`,name})));
  const samples = [
    ['Peta layanan','Dashboard dan klien MCP membaca sumber memori yang sama. Setiap perubahan menambah satu revisi Markdown.'],
    ['Ringkasan sesi','Catat keputusan terakhir dan hal yang masih perlu diuji sebelum melanjutkan sesi.'],
    ['Format catatan','Gunakan judul yang spesifik agar hasil pencarian mudah dibedakan.'],
    ['Warna kategori','Biru, ungu, jingga, dan mint membedakan kelompok di peta. Nama kategori juga ditampilkan.'],
    ['Revisi Markdown','Simpan versi lama agar perubahan isi dapat ditinjau kembali.'],
    ['Tujuan proyek','Susun memori tim agar bisa ditemukan kembali dari dashboard dan asisten.'],
    ['Mode offline','Pratinjau ini memakai data contoh di memori browser.'],
    ['Panel ringkas','Ciutkan kedua panel untuk memperluas peta di layar laptop.'],
    ['Penyimpanan','Pisahkan data catatan dari konfigurasi layanan.'],
    ['Catatan rapat','Tinjau hasil uji peta pada ponsel dan tablet.'],
    ['Batas halaman','Tampilkan hingga empat kategori pada setiap halaman.'],
    ['Pintasan','Tekan / untuk mencari memori. Tutup panel mengambang dengan Escape.'],
    ['Relasi catatan','Gunakan tautan balik untuk melacak asal sebuah keputusan.'],
    ['Panduan tim','Sertakan sumber pada setiap kesimpulan teknis.'],
    ['Versi rilis','Periksa aset aplikasi sebelum menyiapkan rilis.'],
    ['Gerak ringan','Hentikan animasi saat tab tidak terlihat.'],
    ['Rute API','Kelompokkan rute berdasarkan pengguna dan ruang kerja.'],
    ['Serah terima','Tuliskan langkah berikutnya dan status pengujian.'],
    ['Catatan uji','Coba navigasi hanya dengan keyboard.'],
    ['Tipografi','Gunakan label pendek agar mudah dibaca pada layar kecil.'],
    ['Cadangan','Uji pemulihan di direktori terpisah.'],
    ['Sumber data','Gunakan contoh sintetis untuk demonstrasi.'],
    ['Rancangan awal','Arsip desain sebelumnya.'],
    ['Uji warna','Arsip percobaan palet.'],
  ];
  function sample(title:string,content:string,i:number):Note {
    return {id:`n${i}`,title,content,project:'memona',kind:'hub',status:'verified',revision:1,
      source:'Demo',author:'Tim Memona',created_at:'2026-12-01',updated_at:'2026-12-12',
      category:categories[i%4].id,archived:i>=22,related_to:i===0?['n4','n12']:[]};
  }
  let notes = $state(samples.map(([title,content],i)=>sample(title,content,i)));
  let selected = $state<Note>(notes[0]);
  let modal = $state(''), title = $state(''), content = $state('');
  function edit(note?:Note){
    if(note)selected=note;
    title=note?.title||''; content=note?.content||''; modal=note?'Sunting memori':'Memori baru';
  }
  function save(){
    if(!title.trim())return;
    if(modal==='Memori baru'){
      notes.unshift({...sample(title,content,0),id:`n${notes.length}`,category:'hub'});
      selected=notes[0];
    }else{
      selected.title=title;selected.content=content;selected.revision++;
    }
    modal='';
  }
  const change:ChangeCategory=async(action,id,name,parent_id)=>{
    const category=categories.find(c=>c.id===id);
    if(action==='create')categories.push({id,name,parent_id});
    else if(!category)return false;
    else if(action==='rename')category.name=name;
    else if(action==='move')category.parent_id=parent_id;
    else {
      if(notes.some(n=>n.category===id)||categories.some(c=>c.parent_id===id))return false;
      categories=categories.filter(c=>c.id!==id);
    }
    return true;
  };
</script>

<div class="admin-shell with-roots">
  <main class="admin-workspace">
    <div class="admin-topbar">
      <div class="brand admin-mobile-brand"><span class="brand-mark"><Icon name="mark"/></span> memona</div>
      <small>Demo Three.js · Data contoh</small>
    </div>
    <MemoryRoots {notes} {categories} {selected} scope="memona" busy={false} loading={false}
      onopen={n=>selected=n} onmore={edit} onadd={()=>edit()} onlist={()=>modal='Daftar memori'}
      onchange={change} onmove={async(list,id)=>{for(const n of list)n.category=id;}}/>
  </main>
</div>
{#if modal}
  <MemoryModal title={modal} closeLabel="Tutup" onclose={()=>modal=''}>
    {#snippet children()}
      {#if modal==='Daftar memori'}
        {#each notes as n}<button class="quiet" onclick={()=>{selected=n;modal='';}}>{n.title}</button>{/each}
      {:else}
        <form onsubmit={e=>{e.preventDefault();save();}}>
          <label>Judul<input required bind:value={title}/></label>
          <label>Isi<textarea rows="6" bind:value={content}></textarea></label>
          <p>Perubahan demo hilang saat halaman dimuat ulang.</p>
          <button class="primary" disabled={!title.trim()}>Simpan</button>
        </form>
      {/if}
    {/snippet}
  </MemoryModal>
{/if}

<style>
  .admin-topbar small { color:#9dd8d1; font-size:12px; }
  .quiet { width:100%; justify-content:flex-start; }
  form,label { display:grid; gap:10px; }
  @media(max-width:850px){
    .admin-shell.with-roots main.admin-workspace { padding-bottom:10px; }
    .with-roots :global(.roots-bar .list-button) { margin-left:auto; }
    .with-roots :global(.roots-grid) { height:max(280px,calc(100dvh - 132px)); }
  }
</style>
