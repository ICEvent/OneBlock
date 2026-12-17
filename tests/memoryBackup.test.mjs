import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {MemoryCollections} from '../sdk/memory/collections.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {createMemoryBackup,restoreMemoryBackup} from '../sdk/memory/backup.mjs';
const make=(content)=>stageMemoryImport(content,{ownerId:'owner',sourceId:'fixture'})[0];
test('encrypted migration preserves revisions, collection references and suppression',()=>{
 const r=new MemoryRepository('owner'),c=new MemoryCollections(r),a=make('Synthetic original'),b=make('Synthetic revised'),d=make('Synthetic forgotten');
 r.stage(a);r.review(a.id,1,true);r.revise(a.id,2,b);
 r.stage(d);r.review(d.id,1,true);
 const id=c.create('Synthetic collection');c.add(id,a.id);c.add(id,d.id);r.forget(d.id,2);
 const key=randomBytes(32),backup=createMemoryBackup(r,c,key);
 assert.ok(!JSON.stringify(backup).includes(a.content));
 const restored=restoreMemoryBackup(backup,'owner',key);
 assert.deepEqual(restored.repo.snapshot(),r.snapshot());assert.deepEqual(restored.collections.list(),c.list());
 assert.equal(restored.repo.stage(d),false);assert.equal(restored.collections.records(id)[0].revision,3);
 assert.throws(()=>restoreMemoryBackup(backup,'other',key));assert.throws(()=>restoreMemoryBackup(backup,'owner',randomBytes(32)));
});
test('collection restore rejects dangling references',()=>{
 const r=new MemoryRepository('owner');assert.throws(()=>MemoryCollections.restore(r,[{id:'x',name:'X',atomIds:['missing']}]));
});
