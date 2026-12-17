import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {saveRepository,loadRepository} from '../sdk/memory/storage.mjs';
import {buildContext} from '../sdk/memory/context.mjs';
test('import review persist restore context forget',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-'));
 try{
 const path=join(dir,'vault.json'),key=randomBytes(32),repo=new MemoryRepository('owner');
 const [a,b]=stageMemoryImport('Synthetic hiking preference\nPending record',{ownerId:'owner',sourceId:'fixture'});
 repo.stage(a);repo.stage(b);repo.review(a.id,1,true);
 await saveRepository(path,repo,key);
 assert.ok(!(await readFile(path,'utf8')).includes(a.content));
 const restored=await loadRepository(path,'owner',key);
 assert.equal(buildContext(restored,{namespaces:['personal']}).records.length,1);
 assert.equal(buildContext(restored,{namespaces:['other']}).records.length,0);
 assert.throws(()=>buildContext(restored));
 await assert.rejects(loadRepository(path,'other',key));
 restored.forget(a.id,2);await saveRepository(path,restored,key);
 const again=await loadRepository(path,'owner',key);
 assert.equal(again.stage(a),false);
 assert.equal(buildContext(again,{namespaces:['personal']}).records.length,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
