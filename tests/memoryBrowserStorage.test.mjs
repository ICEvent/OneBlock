import test from 'node:test';
import assert from 'node:assert/strict';
import {BrowserMemoryObjects} from '../sdk/memory/browser-storage.mjs';
import {generateRecoveryKey,exportRecoveryKey,importRecoveryKey} from '../sdk/memory/browser-recovery.mjs';
test('recovery key export and import',()=>{
 const key=generateRecoveryKey();
 assert.equal(key.length,32);
 assert.deepEqual(importRecoveryKey(exportRecoveryKey(key)),key);
 assert.throws(()=>importRecoveryKey('invalid'));
 assert.throws(()=>exportRecoveryKey(new Uint8Array(31)));
});
test('encrypted multi-chunk roundtrip, wrong key, scope and corruption',async()=>{
 const storage={owner:{principal:{toText:()=> 'alice'}},storageId:'personal'};
 const parts=[];let info;
 const actor={
  async beginStorageObjectUpload(id,m){assert.equal(id,'personal');assert.equal(m.mimeType,'application/octet-stream');assert.deepEqual(m.fileName,[]);info={...m,objectId:'obj',sessionId:'session',chunkCount:BigInt(Math.ceil(Number(m.size)/512000)),status:{pending:null}};return {ok:info};},
  async uploadObjectChunk(id,n,bytes){assert.equal(id,'session');parts[Number(n)-1]=bytes.slice();return {ok:null};},
  async finalizeObjectUpload(){info={...info,status:{complete:null}};return {ok:info};},
  async getObjectStorageKey(){return [storage];},
  async getObjectInfo(){return {ok:info};},
  async readStorageObjectChunk(k,id,n,purpose){assert.equal(k,storage);assert.equal(purpose,'owner');return {ok:{objectId:id,chunkNum:n,chunkCount:info.chunkCount,objectSize:info.size,data:parts[Number(n)-1]}};}
 };
 const client=new BrowserMemoryObjects(actor,storage,'provider');
 const key=generateRecoveryKey(),snapshot={text:'private-memory-'+ 'x'.repeat(600000)};
 const prepared=await client.prepare(snapshot,key);
 assert.equal(new TextDecoder().decode(prepared.bytes).includes('private-memory'),false);
 const ref=await client.uploadPrepared(prepared);
 assert.ok(parts.length>1);
 assert.deepEqual(await client.download(ref,importRecoveryKey(exportRecoveryKey(key))),snapshot);
 await assert.rejects(client.download(ref,generateRecoveryKey()));
 await assert.rejects(client.download({...ref,provider:'other'},key),/scope/);
 parts[0][0]^=1;
 await assert.rejects(client.download(ref,key),/Digest mismatch/);
});
