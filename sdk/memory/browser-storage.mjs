import {sealBrowserVault,openBrowserVault} from './browser-vault.mjs';
const CHUNK=512000, MAX=10485760;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const unwrap=r=>{if(!r||!Object.hasOwn(r,'ok'))throw Error('Storage request failed');return r.ok;};
export class BrowserMemoryObjects {
 constructor(actor,storage,provider){
  if(!storage?.owner?.principal||!storage.storageId||!provider)throw Error('Explicit owner, provider and storage required');
  this.actor=actor;this.storage=storage;this.provider=provider;
 }
 async verifyBinding(id){
  const keys=await this.actor.getObjectStorageKey(id);
  if(keys.length!==1||keys[0].storageId!==this.storage.storageId||keys[0].owner?.principal?.toText()!==this.storage.owner.principal.toText())throw Error('Object binding mismatch');
 }
 async prepare(snapshot,key){
  const envelope=await sealBrowserVault({owner:this.storage.owner.principal.toText(),provider:this.provider,storageId:this.storage.storageId,snapshot},key);
  const bytes=new TextEncoder().encode(JSON.stringify(envelope));
  if(bytes.length>MAX)throw Error('Encrypted object exceeds limit');
  return {bytes,requestId:crypto.randomUUID()};
 }
 async uploadPrepared({bytes,requestId}){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX||typeof requestId!=='string'||!requestId||requestId.length>128)throw Error('Invalid prepared object');
  const hash=await digest(bytes),count=Math.ceil(bytes.length/CHUNK);
  const s=unwrap(await this.actor.beginStorageObjectUpload(this.storage.storageId,{size:BigInt(bytes.length),mimeType:'application/octet-stream',fileName:[],sha256:[hash],clientRequestId:[requestId]}));
  if(typeof s.sessionId!=='string'||typeof s.objectId!=='string'||s.size!==BigInt(bytes.length)||s.chunkCount!==BigInt(count))throw Error('Invalid session');
  if(!Object.hasOwn(s.status??{},'complete'))for(let i=0;i<count;i++)unwrap(await this.actor.uploadObjectChunk(s.sessionId,BigInt(i+1),bytes.subarray(i*CHUNK,(i+1)*CHUNK)));
  const done=Object.hasOwn(s.status??{},'complete')?s:unwrap(await this.actor.finalizeObjectUpload(s.sessionId));
  if(!Object.hasOwn(done.status??{},'complete')||done.objectId!==s.objectId)throw Error('Incomplete upload');
  await this.verifyBinding(done.objectId);
  const info=unwrap(await this.actor.getObjectInfo(done.objectId));
  if(info.objectId!==done.objectId||info.size!==BigInt(bytes.length)||info.chunkCount!==BigInt(count)||!Object.hasOwn(info.status??{},'complete')||info.sha256?.length!==1||hex(info.sha256[0])!==hex(hash))throw Error('Stored metadata mismatch');
  return {provider:this.provider,storageId:this.storage.storageId,owner:this.storage.owner.principal.toText(),objectId:done.objectId,size:bytes.length,sha256:hex(hash)};
 }
 async download(ref,key){
  if(ref?.provider!==this.provider||ref.storageId!==this.storage.storageId||ref.owner!==this.storage.owner.principal.toText()||typeof ref.objectId!=='string'||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>MAX||!/^[a-f0-9]{64}$/.test(ref.sha256))throw Error('Invalid scoped reference');
  await this.verifyBinding(ref.objectId);
  const count=Math.ceil(ref.size/CHUNK),info=unwrap(await this.actor.getObjectInfo(ref.objectId));
  if(info.objectId!==ref.objectId||info.size!==BigInt(ref.size)||info.chunkCount!==BigInt(count)||!Object.hasOwn(info.status??{},'complete')||info.sha256?.length!==1||hex(info.sha256[0])!==ref.sha256)throw Error('Invalid object metadata');
  const bytes=new Uint8Array(ref.size);
  for(let i=1;i<=count;i++){
   const c=unwrap(await this.actor.readStorageObjectChunk(this.storage,ref.objectId,BigInt(i),'owner'));
   const data=Uint8Array.from(c.data);
   if(c.objectId!==ref.objectId||c.chunkNum!==BigInt(i)||c.chunkCount!==BigInt(count)||c.objectSize!==BigInt(ref.size)||data.length!==Math.min(CHUNK,ref.size-(i-1)*CHUNK))throw Error('Invalid chunk');
   bytes.set(data,(i-1)*CHUNK);
  }
  if(hex(await digest(bytes))!==ref.sha256)throw Error('Digest mismatch');
  await this.verifyBinding(ref.objectId);
  const value=await openBrowserVault(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),key);
  if(value.owner!==ref.owner||value.provider!==ref.provider||value.storageId!==ref.storageId)throw Error('Encrypted scope mismatch');
  return value.snapshot;
 }
}
