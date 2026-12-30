(() => {
  const $=selector=>document.querySelector(selector);
  const workspace=$('#workspace'), stage=$('#stage'), nodes=$('#nodes');
  const tree=$('#tree'), query=$('#query'), editor=$('#editor'), kind=$('#kind');
  const progress=$('#progress'), events=$('#events');
  const menuMode=matchMedia('(max-width: 1079px)');
  const infoMode=matchMedia('(max-width: 875px)');
  const small=matchMedia('(max-width: 650px)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const groups=[
    ['Architecture','Architecture & Schema','#53daff','Core components, interfaces and data structures.'],
    ['AI Context','AI Context & Prompts','#bc7bff','Context used when assembling a new assistant turn.'],
    ['Decision Logs','Decisions & Changelog','#ffb44b','Design choices, rationale and rollout notes.'],
    ['User & Sessions','User & Session Memory','#42d5ad','Preferences and session state in the demo workspace.'],
    ['Archives','Dormant archives','#94a4ba','Historical memory outside the current recall stream.'],
    ['Hub','Hub','#bbdaff','New memories awaiting a category.']
  ].map(([name,title,tone,description],id)=>({name,title,tone,description,id,notes:[]}));
  const files=[
    'architecture system_design database_schema api_endpoints auth_flow storage_layout revision_store request_lifecycle service_map data_contracts migration_schema web_client search_index event_pipeline',
    'session_context system_prompt prompt_templates rag_embeddings context_window retrieval_rules assistant_scope context_budget query_intent citation_format tool_selection planning_context context_handoff task_history response_style note_ranking memory_recall prompt_examples',
    'decision_log_2026 architecture_v2_diff refactoring_notes migration_plan api_versioning caching_decision storage_review release_notes changelog_2025 indexing_tradeoffs rollout_steps',
    'user_profile preference_cache session_history_04 persona_state session_history_03 session_history_02 session_history_01 recent_topics editor_settings pinned_files local_workspace project_context session_goals navigation_history display_preferences',
    'old_specs_2024 archived_ideas draft_file', ''
  ];
  const notes=files.flatMap((list,i)=>list.split(' ').filter(Boolean).map(stem=>{
    const group=groups[i];
    const note={name:stem+'.md',group,body:group.description+'\n\n## '+stem.replaceAll('_',' ')+'\n\n- '+list.split(' ')[0]+'.md',
      tags:[group.name.toLowerCase().replaceAll(' ','-'),stem.replaceAll('_','-')],links:[]};
    group.notes.push(note);
    return note;
  }));
  const byName=stem=>notes.find(n=>n.name===stem+'.md');
  // Retain the full file name in the tree, inspector, tooltip and accessible name.
  const shortNames={
    database_schema:'DB schema',api_endpoints:'API endpoints',rag_embeddings:'Embeddings',prompt_templates:'Templates',
    decision_log_2026:'Decisions 2026',architecture_v2_diff:'Changes v2',
    refactoring_notes:'Refactoring',preference_cache:'Preferences',session_history_04:'Session 04'
  };
  function fileLabel(note,phone) {
    if(!phone) return note.name;
    const stem=note.name.slice(0,-3);
    return Object.hasOwn(shortNames,stem) ? shortNames[stem] : stem[0].toUpperCase()+stem.slice(1).replaceAll('_',' ');
  }
  const total=group=>`${group.notes.length} ${group.notes.length===1?'memory':'memories'}`;
  const examples={
    architecture:['architecture,core-schema','## Root syntax:\n\n- user_profile.md\n  - preference_cache.md\n  - session_history_04.md\n  - persona_state.md\n\n## Users cluster updated'],
    system_design:['architecture,services','## Service boundaries\n\n- Web client\n- Session coordinator\n- Memory repository\n\nThe graph reads a snapshot of the current workspace.'],
    database_schema:['schema,storage','## Entities\n\n- sessions\n- revisions\n- categories\n\nA memory belongs to one category and can reference many other memories.'],
    api_endpoints:['architecture,api','## Interfaces\n\n- Read a memory\n- List categories\n- Follow incoming links\n\nEach response includes the current revision.'],
    auth_flow:['identity,sessions','## Session lifecycle\n\nSign in, open the selected workspace and load the current session.'],
    session_context:['ai-context,session','## CLI_Harness_Session_4\n\nExplore the core schema and follow its links to the user memory cluster.\n\nRecall budget: 4.2k tokens.'],
    system_prompt:['ai-context,prompt','## Response style\n\nCite relevant memories by file name. Separate verified facts from open questions.'],
    prompt_templates:['prompts,templates','## Handoff format\n\n- Current objective\n- Decisions made\n- Next action\n- Supporting files'],
    rag_embeddings:['retrieval,context','## Retrieval pipeline\n\nFind matching passages, rank their relevance and link to the original notes.'],
    context_window:['ai-context,limits','## Context allocation\n\nReserve space for the current request, then retrieve the most relevant supporting notes.'],
    decision_log_2026:['decisions,architecture','## January 2026\n\nKeep the category graph separate from the underlying memory storage.\n\nReviewed: architecture.md'],
    architecture_v2_diff:['changelog,core-schema','## Changes from v1\n\n+ Category roots\n+ Backlinks in inspector\n+ Dormant memory branches'],
    refactoring_notes:['architecture,decisions','## Split the view\n\nShare a single selection between the tree, the graph and the inspector.'],
    migration_plan:['decisions,migration','## Plan\n\n1. Snapshot the workspace.\n2. Validate each category.\n3. Compare incoming links.'],
    user_profile:['user,sessions','## Example profile\n\n- Dark appearance\n- Compact tree view\n- Highlight active roots'],
    preference_cache:['user,preferences','## Saved preferences\n\n- Show labels: yes\n- Signal speed: 1×\n- Default view: roots'],
    session_history_04:['sessions,history','## Session 04\n\nOpened the architecture view, inspected linked decisions and reviewed the updated schema.'],
    persona_state:['user,context','## Active persona\n\nTechnical reviewer. Prioritize clear examples and source references.'],
    old_specs_2024:['archive,specs','## Retired workspace spec\n\nThe first design placed all memories in a single list.'],
    archived_ideas:['archive,ideas','## Parked ideas\n\n- Compare two branches\n- Replay a selected session\n- Group related decisions']
  };
  for(const [stem,[tags,body]] of Object.entries(examples)) Object.assign(byName(stem),{tags:tags.split(','),body});
  for(const group of groups) group.notes.forEach((n,i)=>{
    if(i>0) n.links.push(group.notes[i-1]);
  });
  byName('system_design').links=[byName('database_schema')];
  for(const stem of ['decision_log_2026','architecture_v2_diff','refactoring_notes']) byName(stem).links.push(byName('architecture'));
  byName('architecture').links=['user_profile','preference_cache','session_history_04','persona_state'].map(byName);
  byName('session_history_04').links.push(byName('session_context'));
  let selected=notes[0],focus=groups[0],scene,editing,timer,opener;
  let playing=!reduced.matches,position=0,previousTime=-1;
  const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  function make(tag,parent,text) {
    const el=document.createElement(tag);
    if(text!==undefined) el.textContent=text;
    parent.append(el);
    return el;
  }
  function button(parent,label,action) {
    const b=make('button',parent);
    b.setAttribute('aria-label',label);
    b.title=label;
    b.onclick=action;
    return b;
  }
  function tone(el,color) { el.style.setProperty('--tone',color); }
  function animate(el,props) {
    if(!reduced.matches && window.Motion) Motion.animate(el,props,{duration:.23,ease:[.19,.78,.22,1]});
  }
  function toast(message) {
    const out=$('output');
    clearTimeout(timer);
    out.textContent=message;out.hidden=false;
    timer=setTimeout(()=>{out.hidden=true;},2400);
  }

  // The same panels serve as drawers on smaller displays.
  function panels() {
    const menu=workspace.classList.contains('menuOpen') && menuMode.matches;
    const info=!workspace.classList.contains('infoClosed') && infoMode.matches && !menu;
    $('#shade').hidden=!(menu||info);
    $('#menu').setAttribute('aria-expanded',String(menu));
    $('#reopen').setAttribute('aria-expanded',String(!workspace.classList.contains('infoClosed')));
    $('main').inert=menu||info;
    $('.top').inert=menu||info;
    $('#manager').inert=info;
    $('#inspector').inert=menu;
    $('#reopen').inert=menu;
  }
  function setMenu(open) {
    if(!menuMode.matches) return;
    if(open) {
      opener=document.activeElement;
      if(infoMode.matches) workspace.classList.add('infoClosed');
    }
    workspace.classList.toggle('menuOpen',open);
    panels();
    if(open) $('#hideMenu').focus();
    else if(opener?.isConnected && opener.offsetWidth) opener.focus({preventScroll:true});
    else $('#menu').focus({preventScroll:true});
  }
  function setInfo(open) {
    if(open && workspace.classList.contains('menuOpen')) setMenu(false);
    if(open && infoMode.matches && workspace.classList.contains('infoClosed')) opener=document.activeElement;
    workspace.classList.toggle('infoClosed',!open);
    panels();
    if(open && infoMode.matches) $('#hideInfo').focus({preventScroll:true});
    else if(!open) {
      const origin=opener?.isConnected && opener.offsetWidth ? opener : nodes.querySelector('[aria-current=true]');
      (infoMode.matches && origin ? origin : $('#reopen')).focus({preventScroll:true});
    }
  }
  function resizePanels() {
    workspace.classList.remove('menuOpen');
    workspace.classList.toggle('infoClosed',infoMode.matches);
    panels();
  }
  infoMode.onchange=menuMode.onchange=resizePanels;
  $('#menu').onclick=()=>setMenu(true);
  $('#hideMenu').onclick=()=>setMenu(false);
  $('#hideInfo').onclick=()=>setInfo(false);
  $('#reopen').onclick=()=>{setInfo(true);$('#hideInfo').focus();};
  $('#shade').onclick=()=>workspace.classList.contains('menuOpen') ? setMenu(false) : setInfo(false);

  function renderScope() {
    $('#active span').textContent=focus ? `Active Cluster Views: 1 Category (${focus.name} focused)` : 'Active Cluster Views: All Categories';
    $('#allFiles span').textContent=`${notes.length} .md files`;
    $('#scope strong').textContent=focus ? (stage.clientWidth<650 ? focus.name : `Focus view: ${focus.title}`) : 'All categories';
    $('#scope small').textContent=focus ? `(${total(focus)}) · Click to reset` : `${notes.length} memories · Click to focus selection`;
    $('#scope').title=focus ? 'Reset category focus' : 'Focus '+selected.group.name;
    $('#scope').setAttribute('aria-label',$('#scope strong').textContent+' · '+$('#scope').title);
    for(const group of groups) {
      group.button.setAttribute('aria-pressed',String(focus===group));
      group.button.hidden=group.id===4 || (group.id===5 && !group.notes.length);
      group.button.querySelector('small').textContent=group.notes.length;
    }
  }
  function setScope(group) {
    if(workspace.classList.contains('menuOpen')) setMenu(false);
    if(infoMode.matches && !workspace.classList.contains('infoClosed')) setInfo(false);
    focus=focus===group ? null : group;
    if(focus?.notes.length && selected.group!==focus) selected=focus.notes[0];
    query.value='';
    render();
    if(focus && !focus.notes.length) toast('No memories in this category.');
    animate($('#scope'),{opacity:[.6,1]});
  }
  for(const group of groups) {
    const b=button($('#groups'),group.name,()=>setScope(group));
    tone(b,group.tone);
    make('i',b);make('span',b,group.name);make('small',b);
    group.button=b;
    kind.add(new Option(group.name,String(group.id)));
  }
  $('#scope').onclick=()=>setScope(focus||selected.group);

  function choose(note) {
    const wasGraph=nodes.contains(document.activeElement);
    const wasLink=$('#links').contains(document.activeElement);
    selected=note;
    if(focus) focus=note.group;
    setInfo(true);
    render();
    if(wasGraph && !infoMode.matches) nodes.querySelector('[aria-current=true]')?.focus({preventScroll:true});
    if(wasLink && !infoMode.matches) $('#content').focus({preventScroll:true});
    animate($('#content'),{opacity:[.45,1]});
  }
  const collapsed=new Set(['Other files']);
  function folder(label,list) {
    if(!list.length) return;
    const b=button(tree,label,()=>{
      if(collapsed.has(label)) collapsed.delete(label); else collapsed.add(label);
      update();
    });
    b.className='folder';
    const files=make('div',tree);
    files.className='files';
    function update() {
      files.hidden=collapsed.has(label);
      b.innerHTML=icon('down')+icon(files.hidden?'closed':'folder');
      b.firstElementChild.classList.add('chevron');
      b.append(label);
      b.setAttribute('aria-expanded',String(!files.hidden));
    }
    update();
    list.forEach(n=>entry(files,n));
  }
  function entry(parent,n) {
    const b=button(parent,n.name,()=>choose(n));
    b.className='entry';
    b.innerHTML=icon('file');
    make('span',b,n.name);
    tone(b,n.group.tone);
    b.setAttribute('aria-current',String(n===selected));
  }
  function renderTree() {
    const prev=tree.contains(document.activeElement) ? document.activeElement.title : null;
    tree.replaceChildren();
    const q=query.value.trim().toLowerCase();
    if(q) {
      const hits=notes.filter(n=>[n.name,n.body,n.group.name,...n.tags.map(t=>'#'+t)].join(' ').toLowerCase().includes(q));
      make('p',tree,hits.length ? `${hits.length} matching ${hits.length===1?'file':'files'}` : 'No matching files.');
      hits.forEach(n=>entry(tree,n));
    } else {
      const root=button(tree,'Memona · all files',()=>{if(focus) setScope(focus);else toggleSearch(true);});
      root.className='root';root.innerHTML=icon('folder')+'MEMONA';
      const visible=focus ? [...focus.notes] : groups.slice(0,4).flatMap(g=>g.notes.slice(0,5));
      if(!visible.includes(selected)) visible.unshift(selected);
      if(focus && visible.length>9) {
        const first=visible.slice(0,5);
        for(const n of notes) if(n.links.includes(selected) && !first.includes(n)) first.push(n);
        if(!first.includes(selected)) first.unshift(selected);
        visible.splice(0,visible.length,...first);
      }
      folder('memories',visible);
      folder('Other files',notes.filter(n=>n.group.id<4 && !visible.includes(n)));
      if(focus!==groups[5]) folder('Hub',groups[5].notes.filter(n=>!visible.includes(n)));
      if(focus!==groups[4]) groups[4].notes.filter(n=>!visible.includes(n)).forEach(n=>entry(tree,n));
    }
    if(prev) [...tree.querySelectorAll('button')].find(b=>b.title===prev)?.focus({preventScroll:true});
  }
  function toggleSearch(show,term='') {
    if(show && menuMode.matches && !workspace.classList.contains('menuOpen')) setMenu(true);
    $('#searchField').hidden=!show;
    $('#searchToggle').setAttribute('aria-expanded',String(show));
    query.value=term;
    renderTree();
    if(show) {query.focus();query.select();}
    else $('#searchToggle').focus();
  }
  query.oninput=renderTree;
  $('#searchToggle').onclick=()=>toggleSearch($('#searchField').hidden);
  $('#allFiles').onclick=()=>toggleSearch(true);

  function inspect() {
    $('#inspector').scrollTop=0;
    $('#name').textContent=selected.name;
    $('#name').title=selected.name;
    const content=$('#content');
    content.replaceChildren();
    make('b',content,'## '+selected.name+'\n\n');
    selected.tags.forEach((tag,i)=>{
      content.append(i?'       ':'Tags:  ');
      make('span',content,'#'+tag+'\n');
    });
    content.append('\n');
    for(const line of selected.body.split('\n')) {
      if(line.startsWith('#')) make('em',content,line+'\n');
      else content.append(line+'\n');
    }
    content.scrollTop=0;
    $('#tags').replaceChildren();
    for(const tag of selected.tags) {
      const b=button($('#tags'),'Find #'+tag,()=>toggleSearch(true,'#'+tag));
      b.textContent='#'+tag;
    }
    const backlinks=notes.filter(n=>n.links.includes(selected));
    $('#links').replaceChildren();
    if(!backlinks.length) make('small',$('#links'),'No incoming links');
    for(const n of backlinks) {
      const b=button($('#links'),n.name,()=>choose(n));
      b.innerHTML=icon('arrow');make('span',b,n.name);
    }
    $('#key').replaceChildren();$('#chart').replaceChildren();
    const max=Math.max(1,...groups.map(g=>g.notes.length));
    for(const group of groups.filter(g=>g.id<4 || (g.id===5 && g.notes.length))) {
      const b=button($('#key'),`${group.name}: ${group.notes.length} files`,()=>setScope(group));
      tone(b,group.tone);make('i',b);b.append(group.name);
      const bar=make('i',$('#chart'));tone(bar,group.tone);
      bar.style.height=`${group.notes.length/max*100}%`;
    }
  }

  function draw() {
    if(!scene || !stage.clientWidth || !stage.clientHeight) return;
    const session=$('#session');
    const stem=session.offsetTop+session.offsetHeight;
    const layout=rootLayout(stage.clientWidth,stage.clientHeight,groups,selected,stem);
    const {h,branches,archiveTitle,roots,shoots,inbox,compact,phone,short}=layout;
    const before=nodes.contains(document.activeElement) ? document.activeElement.title : null;
    nodes.replaceChildren();
    stage.parentElement.style.setProperty('--recall',stem+Math.min(32,h*.053)+'px');
    function control(p,label,style,group,action,note) {
      const b=button(nodes,label,action);
      b.className=style;
      b.style.left=p.x+'px';b.style.top=p.y+'px';
      tone(b,group.tone);
      if(note) {
        b.setAttribute('aria-current',String(note===selected));
        b.dataset.file=note.name;
      }
      else b.setAttribute('aria-pressed',String(focus===group));
      b.onpointerenter=b.onfocus=()=>{scene.hover=note||group;};
      b.onpointerleave=b.onblur=()=>{scene.hover=null;};
      return b;
    }
    function leaf(p,archive=false,hiddenLabel=false) {
      const n=p.note;
      const style=`leaf ${p.sign<0?'left':''} ${archive?'archive':''} ${!p.sign?'center':''}`;
      const b=control(p,n.name+' · '+n.group.name,style,n.group,()=>choose(n),n);
      b.style.maxWidth=Math.max(26,p.space+(small.matches?10:13))+'px';
      if(!hiddenLabel) make('span',b,fileLabel(n,phone));
    }
    for(const {hub,title,group,leaves} of branches) {
      const label=`${group.title} · ${total(group)}`;
      const toggle=()=>setScope(group);
      const caption=control(title,label,'caption',group,toggle);
      make('strong',caption,compact||short?group.name:group.title);
      make('small',caption,(compact?'':'Category: '+group.name+' // ')+total(group));
      control(hub,'Focus '+group.name,'hub',group,toggle);
      leaves.forEach(p=>leaf(p));
    }
    for(const p of shoots) {
      const n=p.note;
      control(p,n.name+' · '+n.group.name,'shoot',n.group,()=>choose(n),n);
    }
    roots.forEach(p=>leaf(p,true,!p.sign));
    const archive=control(archiveTitle,'Dormant archives','archiveTitle',groups[4],()=>setScope(groups[4]));
    archive.textContent=short?'ARCHIVES':'DORMANT ARCHIVES';
    if(inbox) {
      const b=control(inbox,inbox.note.name+' · Hub','inbox',groups[5],()=>choose(inbox.note),inbox.note);
      b.textContent=phone?'Hub':`Hub · ${groups[5].notes.length}`;
    }
    scene.show(layout,focus,selected);
    if(before) [...nodes.children].find(b=>b.title===before)?.focus({preventScroll:true});
  }
  function render() { renderScope();renderTree();inspect();draw(); }
  new ResizeObserver(()=>{
    if(!scene || (scene.w===stage.clientWidth && scene.h===stage.clientHeight)) return;
    renderScope();draw();
  }).observe(stage);

  function edit(note) {
    editing=note;
    $('#editTitle').textContent=note?'Edit memory':'New memory';
    $('#filename').value=note?.name||'';
    kind.value=String(note?.group.id??5);kind.disabled=!note;
    $('#keywords').value=note?.tags.join(', ')||'';
    $('#body').value=note?.body||'';
    $('#error').textContent='';
    $('#filename').removeAttribute('aria-invalid');
    $('#save').textContent=note?'Save':'Save to Hub';
    editor.showModal();
    animate(editor,{opacity:[0,1],y:[10,0]});
  }
  $('#edit').onclick=()=>edit(selected);
  $('#add').onclick=()=>edit(null);
  $('#dismiss').onclick=$('#cancel').onclick=()=>editor.close();
  $('form').onsubmit=e=>{
    e.preventDefault();
    const stem=$('#filename').value.trim().replace(/\.md$/i,'').trim();
    const name=stem+'.md';
    const invalid=!stem || /[\\/]/.test(stem);
    if(invalid || notes.some(n=>n!==editing && n.name.toLowerCase()===name.toLowerCase())) {
      $('#error').textContent=invalid?'Enter a file name without a path.':'That file name is already in use.';
      $('#filename').setAttribute('aria-invalid','true');$('#filename').focus();return;
    }
    const group=editing ? groups[+kind.value] : groups[5];
    const tags=$('#keywords').value.split(',').map(t=>t.trim().replace(/^#+/,'')).filter(Boolean);
    const note=editing||{links:[]};
    if(!editing) notes.push(note);
    if(note.group!==group) {
      if(editing) note.group.notes.splice(note.group.notes.indexOf(note),1);
      group.notes.unshift(note);
    }
    Object.assign(note,{name,group,tags:tags.length?tags:['memona'],body:$('#body').value});
    editor.close();query.value='';collapsed.delete('memories');focus=group;
    choose(note);toast('Saved to '+group.name);
  };

  for(const [i,id] of [0,0,1,2,3,3,4,4,0,1,2,4,4,0,1,0,2,1,3,4,1,4,3].entries()) {
    const dot=make('i',events);tone(dot,groups[id].tone);
    dot.style.left=`${4+i*4.15+Math.sin(i)*1.28}%`;
  }
  function onFrame(seconds) {
    position=seconds;
    const value=Math.round(seconds/24*1000);
    if(previousTime===value) return;
    progress.value=String(value);
    progress.setAttribute('aria-valuetext',`${seconds.toFixed(1)} of 24 seconds`);
    events.style.setProperty('--now',value/10+'%');
    previousTime=value;
  }
  function playback() {
    $('#start').setAttribute('aria-pressed',String(playing));
    $('#stop').setAttribute('aria-pressed',String(!playing));
    if(!scene) return;
    scene.playing=playing && !document.hidden;
    scene.trails=$('#trails').checked;
    scene.speed=Number($('#speed').value);
    scene.refresh();
  }
  function seek(time) {
    onFrame(time);
    if(scene) {scene.elapsed=time;scene.refresh();}
  }
  $('#start').onclick=()=>{playing=true;playback();};
  $('#stop').onclick=()=>{playing=false;playback();};
  $('#restart').onclick=()=>seek(0);
  $('#session').onclick=()=>{seek(0);playing=true;playback();};
  progress.oninput=()=>seek(Number(progress.value)*24/1000);
  $('#speed').onchange=$('#trails').onchange=playback;
  $('#labels').onchange=e=>nodes.classList.toggle('noLabels',!e.target.checked);
  reduced.onchange=()=>{playing=!reduced.matches;playback();};
  document.addEventListener('visibilitychange',playback);
  for(const [id,trigger] of [['help','guide'],['settings','options']]) {
    const pop=$('#'+id);
    pop.ontoggle=e=>{
      if(e.newState!=='open') return;
      const anchor=$('#'+trigger).getBoundingClientRect();
      pop.style.left=Math.max(10,anchor.right-pop.offsetWidth)+'px';
      pop.style.top=Math.max(8,id==='help'?anchor.bottom+8:anchor.top-pop.offsetHeight-8)+'px';
    };
  }
  document.addEventListener('keydown',e=>{
    if(editor.open) {
      if(e.key==='Enter' && (e.ctrlKey||e.metaKey)) {e.preventDefault();$('form').requestSubmit();}
      return;
    }
    if(document.querySelector(':popover-open')) return;
    if(e.key==='Escape') {
      if(!$('#searchField').hidden && (!menuMode.matches || workspace.classList.contains('menuOpen'))) toggleSearch(false);
      else if(!$('#shade').hidden) $('#shade').click();
      else if(focus) setScope(focus);
    } else if(!e.target.matches('input,textarea,select') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if(e.key==='/') {e.preventDefault();toggleSearch(true);}
      if(e.key===' ' && !e.target.closest('button')) {e.preventDefault();playing=!playing;playback();}
    }
  });
  resizePanels();render();onFrame(0);playback();
  createRoots(stage,map=>{
    scene=map;scene.elapsed=position;
    draw();playback();$('#loading').hidden=true;
  },onFrame).catch(error=>{
    console.error(error);
    $('#loading').textContent='Open in a current browser to view the animated graph.';
  });
})();
