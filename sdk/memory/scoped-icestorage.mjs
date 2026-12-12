import {createHash,randomUUID} from 'node:crypto';
import {createMemoryBackup,restoreMemoryBackup} from './backup.mjs';
const CHUNK=512000,MAX=10485760,MIME='application/octet-stream';
const digest=b=>createHash('sha256').update(b).digest();
function unwrap(r){if(!r||!Object.hasOwn(r,'ok'))throw Error('IceStorage request failed');return r.ok;}
function checkHash(value,hash){if(!Array.isArray(value)||value.length!==1||!Buffer.from(value[0]).equals(hash))throw Error('IceStorage digest mismatch');}
// Actor must be authenticated as the storage owner. No plaintext leaves this adapter.
export class ScopedMemoryObjects{
 constructor(actor,storage){if(!storage?.owner?.principal||!storage.storageId)throw Error('Explicit storage key required');this.actor=actor;this.storage=storage;}
 async verifyBinding(id){const result=await this.actor.getObjectStorageKey(id);if(!Array.isArray(result)||result.length!==1)throw Error('Memory storage binding unavailable');const k=result[0];if(k.storageId!==this.storage.storageId||k.owner?.principal?.toText()!==this.storage.owner.principal.toText())throw Error('Memory storage binding mismatch');}
 prepare(repo,collections,key){return {bytes:Buffer.from(JSON.stringify(createMemoryBackup(repo,collections,key))),requestId:randomUUID()};}
 async uploadPrepared({bytes,requestId}){
  bytes=Buffer.from(bytes);if(!requestId||bytes.length<1)throw Error('Invalid prepared upload');
  if(bytes.length>MAX)throw Error('Memory backup exceeds IceStorage object limit');
  const hash=digest(bytes),count=Math.ceil(bytes.length/CHUNK);
  const session=unwrap(await this.actor.beginStorageObjectUpload(this.storage.storageId,{size:BigInt(bytes.length),mimeType:MIME,fileName:[],sha256:[hash],clientRequestId:[requestId]}));
  if(typeof session.sessionId!=='string'||typeof session.objectId!=='string'||session.size!==BigInt(bytes.length)||session.chunkCount!==BigInt(count))throw Error('Invalid upload session');
  if(!Object.hasOwn(session.status??{},'complete')) for(let i=0;i<count;i++)unwrap(await this.actor.uploadObjectChunk(session.sessionId,BigInt(i+1),bytes.subarray(i*CHUNK,(i+1)*CHUNK)));
  const done=Object.hasOwn(session.status??{},'complete')?session:unwrap(await this.actor.finalizeObjectUpload(session.sessionId));
  if(!Object.hasOwn(done.status??{},'complete')||done.objectId!==session.objectId)throw Error('Upload not complete');
  await this.verifyBinding(done.objectId);
  return {objectId:done.objectId,size:bytes.length,sha256:hash.toString('hex')};
 }
 async download(ref,ownerId,key){
  if(!ref||typeof ref.objectId!=='string'||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>MAX||!/^[a-f0-9]{64}$/.test(ref.sha256))throw Error('Invalid memory object reference');
  if(ownerId!==this.storage.owner.principal.toText())throw Error('Memory owner mismatch');
  await this.verifyBinding(ref.objectId);
  const hash=Buffer.from(ref.sha256,'hex'),count=Math.ceil(ref.size/CHUNK);
  const info=unwrap(await this.actor.getObjectInfo(ref.objectId));
  if(info.objectId!==ref.objectId||info.size!==BigInt(ref.size)||info.chunkCount!==BigInt(count)||!Object.hasOwn(info.status??{},'complete'))throw Error('Invalid object metadata');
  checkHash(info.sha256,hash);
  const parts=[];
  for(let i=1;i<=count;i++){
   const c=unwrap(await this.actor.readStorageObjectChunk(this.storage,ref.objectId,BigInt(i),'owner'));
   const data=Buffer.from(c.data);
   if(c.objectId!==ref.objectId||c.chunkNum!==BigInt(i)||c.chunkCount!==BigInt(count)||c.objectSize!==BigInt(ref.size)||data.length!==Math.min(CHUNK,ref.size-(i-1)*CHUNK))throw Error('Invalid object chunk');
   parts.push(data);
  }
  const bytes=Buffer.concat(parts);if(!digest(bytes).equals(hash))throw Error('IceStorage digest mismatch');
  return restoreMemoryBackup(JSON.parse(bytes.toString('utf8')),ownerId,key);
 }
}
