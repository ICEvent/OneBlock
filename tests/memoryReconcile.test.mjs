import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {reconcileMemory,acceptReconciliation} from '../sdk/memory/reconcile.mjs';
const make=(content,sourceId,kind='state',subject='Synthetic project')=>stageMemoryImport(JSON.stringify([{content,kind,subject}]),{ownerId:'owner',sourceId,format:'json'})[0];
test('reconciliation is nonmutating and updates require explicit acceptance',()=>{
 const r=new MemoryRepository('owner'),a=make('pending','a'),b=make('complete','b');
 r.stage(a);r.review(a.id,1,true);
 const before=r.snapshot(),plan=reconcileMemory(r,b);
 assert.equal(plan.action,'review_update');assert.deepEqual(r.snapshot(),before);
 acceptReconciliation(r,b,plan);assert.equal(r.list()[0].content,'complete');
 assert.throws(()=>acceptReconciliation(r,b,plan));
 const c=make('complete','c'),merge=reconcileMemory(r,c);
 assert.equal(merge.action,'merge_provenance');acceptReconciliation(r,c,merge);
 assert.deepEqual(r.list()[0].provenance.map(p=>p.sourceId),['b','c']);
 r.forget(a.id,4);assert.equal(reconcileMemory(r,b).action,'blocked');
});
test('conflicting facts and independent experiences are distinguished',()=>{
 const r=new MemoryRepository('owner'),a=make('A','a','fact');
 r.stage(a);r.review(a.id,1,true);
 assert.equal(reconcileMemory(r,make('B','b','fact')).action,'review_conflict');
 const e=make('Walk A','a','experience');r.stage(e);r.review(e.id,1,true);
 assert.equal(reconcileMemory(r,make('Walk B','b','experience')).action,'stage_new');
});
