import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {IceStorageMemoryObjects} from '../sdk/memory/icestorage.mjs';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {MemoryCollections} from '../sdk/memory/collections.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
test('IceStorage Candid-shaped encrypted multi-chunk roundtrip',async()=>{
 let request,parts=[];const actor={
 async beginObjectUpload(r){request=r;return {ok:{sessionId:'s',objectId:'o',size:r.size,chunkCount:(r.size+511999n)/512000n}};},
 async uploadObjectChunk(s,i,b){assert.equal(s,'s');assert.equal(i,BigInt(parts.length+1));parts.push(Buffer.from(b));return {ok:null};},
 async finalizeObjectUpload(){return {ok:{objectId:'o',status:{complete:null}}};},
 async getObjectInfo(){return {ok:{objectId:'o',size:request.size,chunkCount:BigInt(parts.length),status:{complete:null},sha256:request.sha256}};},
 async readObjectChunk(o,i){return {ok:{objectId:o,chunkNum:i,chunkCount:BigInt(parts.length),objectSize:request.size,data:parts[Number(i)-1]}};}
 };
 const repo=new MemoryRepository('owner'),c=new MemoryCollections(repo),key=randomBytes(32);
 const [a]=stageMemoryImport('synthetic '+ 'x'.repeat(600000),{ownerId:'owner',sourceId:'fixture'});
 repo.stage(a);repo.review(a.id,1,true);
 const adapter=new IceStorageMemoryObjects(actor),ref=await adapter.upload(repo,c,key);
 assert.ok(parts.length>1);assert.ok(!Buffer.concat(parts).includes('synthetic'));
 const restored=await adapter.download(ref,'owner',key);assert.deepEqual(restored.repo.snapshot(),repo.snapshot());
 parts[0][0]^=1;await assert.rejects(()=>adapter.download(ref,'owner',key),/digest mismatch/);
});
