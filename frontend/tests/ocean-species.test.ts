import test from 'node:test';
import assert from 'node:assert/strict';
import { oceanSpecies } from '../src/lib/ocean-species.ts';

test('ocean silhouettes follow note roles, with project summaries taking priority',()=>{
  for(const kind of ['hub','fact','decision','knowledge','handoff','other']){
    assert.equal(oceanSpecies({kind}),'plankton');
  }
  assert.equal(oceanSpecies({kind:'skill'}),'jellyfish');
  assert.equal(oceanSpecies({kind:'hub',is_project_summary:true}),'coral');
  assert.equal(oceanSpecies({kind:'skill',is_project_summary:true}),'coral');
});
