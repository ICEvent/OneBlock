import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
const make=(content,sourceId)=>stageMemoryImport(content,{ownerId:'owner',sourceId})[0];
test('explicit revision retains history and provenance',()=>{
 const r=new MemoryRepository('owner'),a=make('Old synthetic state','first'),b=make('New synthetic state','second');
 r.stage(a);r.review(a.id,1,true);
 const next=r.revise(a.id,2,b);
 assert.equal(next.revision,3);assert.deepEqual(next.provenance,b.provenance);
 assert.deepEqual(r.history(a.id)[0].provenance,a.provenance);
 assert.equal(r.history(a.id)[0].content,a.content);
 assert.throws(()=>r.revise(a.id,2,b));
 const restored=MemoryRepository.restore(r.snapshot(),'owner');
 assert.deepEqual(restored.snapshot(),r.snapshot());
 restored.forget(a.id,3);
 assert.equal(restored.history(a.id).length,0);
 assert.equal(restored.stage(a),false);assert.equal(restored.stage(b),false);
});
