import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {SDKMemoryObjects} from '../sdk/memory/sdk-icestorage.mjs';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {MemoryCollections} from '../sdk/memory/collections.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
function fixture(){
 const repo=new MemoryRepository('owner'),collections=new MemoryCollections(repo),key=randomBytes(32);
 const [atom]=stageMemoryImport('synthetic '+ 'x'.repeat(600000),{ownerId:'owner',sourceId:'fixture'});
 repo.stage(atom);repo.review(atom.id,1,true);
 const calls=[];let bytes;
 const client={storageBindingId:'binding',async putFile(input){calls.push(input);bytes=Buffer.from(input.bytes);return {storageBindingId:'binding',assetId:'object'};},async getFile(ref){assert.deepEqual(ref,{storageBindingId:'binding',assetId:'object'});return {assetId:'object',contentType:'application/octet-stream',bytes};}};
 return {repo,collections,key,calls,client,bridge:new SDKMemoryObjects(client,'owner'),corrupt:()=>{bytes[0]^=1;}};
}
test('SDK bridge preserves encrypted backup and durable request ID',async()=>{
 const f=fixture(),p=f.bridge.prepare(f.repo,f.collections,f.key);
 const ref=await f.bridge.uploadPrepared(p);
 assert.deepEqual(await f.bridge.uploadPrepared(p),ref);
 assert.equal(f.calls[0].idempotencyKey,p.requestId);
 assert.deepEqual(f.calls[0],f.calls[1]);
 assert.ok(!p.bytes.includes('synthetic'));
 const restored=await f.bridge.download(ref,'owner',f.key);
 assert.deepEqual(restored.repo.snapshot(),f.repo.snapshot());
 f.corrupt();await assert.rejects(f.bridge.download(ref,'owner',f.key),/digest mismatch/);
});
test('SDK bridge rejects foreign binding and owner before reading',async()=>{
 const f=fixture(),ref=await f.bridge.uploadPrepared(f.bridge.prepare(f.repo,f.collections,f.key));
 f.client.getFile=async()=>assert.fail('must not read');
 await assert.rejects(f.bridge.download({...ref,storageBindingId:'other'},'owner',f.key),/Invalid Memory reference/);
 await assert.rejects(f.bridge.download(ref,'other',f.key),/Invalid Memory reference/);
});
test('SDK bridge rejects foreign returned asset binding',async()=>{
 const f=fixture();f.client.putFile=async()=>({storageBindingId:'other',assetId:'object'});
 await assert.rejects(f.bridge.uploadPrepared(f.bridge.prepare(f.repo,f.collections,f.key)),/binding mismatch/);
});
