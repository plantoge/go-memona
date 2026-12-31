<script lang="ts">
  import KnowledgeGraph from '../src/lib/components/KnowledgeGraph.svelte';
  import OceanMenu from '../src/lib/components/OceanMenu.svelte';
  import type {GraphData} from '../src/lib/types';

  const nodes=Array.from({length:120},(_,i)=>({
    id:String(i),project:`Proyek ${i%5}`,title:`Memori ${i}`,archived:false,
    revision:1,updated_at:'',kind:i>=5&&i%8===5?'skill':'hub',status:'verified',is_project_summary:i<5
  }));
  const data:GraphData={nodes,truncated:false,edges:nodes.slice(1).map((n,i)=>({
    from:n.id,to:String(i<4?0:(i+1)%5),type:'related_to'
  }))};
</script>
{#snippet menu()}<OceanMenu><button type="button">Memori</button></OceanMenu>{/snippet}
<KnowledgeGraph {menu} {data} projects={[]} loading={false} projectLoading={false}
  onsearch={()=>{}} onopen={()=>{}} onrefresh={()=>{}} onpreview={async id=>`Ini cuplikan Markdown dari data demo untuk memori ${id}.`} />
