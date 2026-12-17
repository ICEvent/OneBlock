import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStorageCommands} from '../sdk/memory/storage-commands.mjs';
test('storage commands preserve intent on failure and restore scoped context',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'storage-commands-'));
 try{
  const referencePath=join(dir,'ref'),journalPath=join(dir,'intent');
  const repo={snapshot:()=>({ownerId:'owner'}),list:()=>[{id:'1',namespace:'personal',status:'active',kind:'fact',subject:'test',content:'allowed',revision:1}]};
  const ref={storageBindingId:'binding',objectId:'object',size:3,sha256:'a'.repeat(64)};
  let fail=true;
  const bridge={ownerId:'owner',bindingId:'binding',storageScope:{owner:'owner',storageId:'s',canisterId:'c'},prepare:()=>({bytes:Buffer.from('abc'),requestId:'request'}),async uploadPrepared(p){assert.equal(p.requestId,'request');if(fail)throw Error('offline');return ref;},async download(r,o,k){assert.deepEqual(r,ref);assert.equal(o,'owner');assert.equal(k.length,32);return {repo,collections:{}};}};
  const commands=createStorageCommands({bridge,network:'local',journalPath,referencePath,resolveReference:async()=>JSON.parse(await readFile(referencePath,'utf8')),resolveKey:async()=>Buffer.alloc(32,7)});
  assert.equal(commands.status().storageId,'s');
  await assert.rejects(commands.push(repo,{}),/offline/);
  fail=false;
  assert.deepEqual(await commands.recover(),ref);
  assert.equal((await commands.pull()).repo,repo);
  assert.equal((await commands.context({namespace:'personal'})).records[0].content,'allowed');
  assert.equal((await commands.context({namespace:'finance'})).records.length,0);
  await assert.rejects(commands.push({snapshot:()=>({ownerId:'foreign'})},{}),/Owner mismatch/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('storage commands clear owned keys even on failure',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'storage-key-cleanup-'));
 try{
  let key,copy;
  const bridge={ownerId:'owner',bindingId:'binding',storageScope:{owner:'owner',storageId:'s',canisterId:'c'},async download(ref,owner,k){copy=k;throw Error('offline');}};
  const commands=createStorageCommands({bridge,network:'local',journalPath:join(dir,'intent'),referencePath:join(dir,'ref'),resolveReference:async()=>({storageBindingId:'binding'}),resolveKey:async()=>key=Buffer.alloc(32,7),ownsResolvedKey:true});
  await assert.rejects(commands.pull(),/offline/);
  assert.ok(copy.every(x=>x===0));assert.ok(key.every(x=>x===0));
  await assert.rejects(commands.push({snapshot:()=>({ownerId:'foreign'})},{}),/Owner mismatch/);
  assert.ok(key.every(x=>x===0));
 }finally{await rm(dir,{recursive:true,force:true});}
});
