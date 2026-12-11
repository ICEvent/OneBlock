import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {MemoryCollections} from '../sdk/memory/collections.mjs';
import {exportPortable,stagePortable} from '../sdk/memory/portable.mjs';
test('collections reference active atoms and hide forgotten records',()=>{
 const r=new MemoryRepository('owner'),[a]=stageMemoryImport('Synthetic memory',{ownerId:'owner',sourceId:'fixture'});
 r.stage(a);const c=new MemoryCollections(r),x=c.create('Projects'),y=c.create('Knowledge');
 assert.throws(()=>c.add(x,a.id));r.review(a.id,1,true);c.add(x,a.id);c.add(y,a.id);c.add(x,a.id);
 assert.equal(c.records(x).length,1);assert.equal(c.records(y).length,1);
 r.forget(a.id,2);assert.equal(c.records(x).length,0);
});
test('portable export scopes active data and import resets trust',()=>{
 const r=new MemoryRepository('owner'),[a,b]=stageMemoryImport('Synthetic active\nSynthetic pending',{ownerId:'owner',sourceId:'fixture'});
 r.stage(a);r.stage(b);r.review(a.id,1,true);
 const c=new MemoryCollections(r),id=c.create('Example');c.add(id,a.id);
 assert.throws(()=>exportPortable(r));
 const p=exportPortable(r,{namespaces:['personal'],collections:c});
 assert.equal(p.records.length,1);assert.equal(p.collections.length,1);assert.equal(exportPortable(r,{namespaces:['other']}).records.length,0);
 const [imported]=stagePortable(JSON.stringify(p),{ownerId:'new-owner',sourceId:'migration'});
 assert.equal(imported.ownerId,'new-owner');assert.equal(imported.status,'proposed');assert.equal(imported.provenance[0].assertionType,'unknown');assert.notEqual(imported.id,a.id);
});
