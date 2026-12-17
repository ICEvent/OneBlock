import {createHash,randomUUID} from 'node:crypto';
import {createMemoryBackup,restoreMemoryBackup} from './backup.mjs';
const MAX=10485760,MIME='application/octet-stream';
const digest=b=>createHash('sha256').update(b).digest('hex');
// Construct client using connectMemoryOwner from the pinned ICEStorage SDK.
// The caller must bind that authenticated client to the trusted owner and endpoint.
export class SDKMemoryObjects {
 constructor(client,ownerId){
  if(!client?.storageBindingId||typeof client.putFile!=='function'||typeof client.getFile!=='function'||!ownerId)throw Error('Validated Memory client and owner required');
  this.client=client;this.ownerId=ownerId;this.bindingId=client.storageBindingId;
 }
 prepare(repo,collections,key){
  return {bytes:Buffer.from(JSON.stringify(createMemoryBackup(repo,collections,key))),requestId:randomUUID()};
 }
 async uploadPrepared({bytes,requestId}){
  bytes=Buffer.from(bytes);
  if(!requestId||bytes.length<1||bytes.length>MAX)throw Error('Invalid prepared upload');
  const ref=await this.client.putFile({bytes,idempotencyKey:requestId,contentType:MIME});
  if(ref?.storageBindingId!==this.bindingId||typeof ref.assetId!=='string'||!ref.assetId)throw Error('Memory asset binding mismatch');
  return {storageBindingId:this.bindingId,objectId:ref.assetId,size:bytes.length,sha256:digest(bytes)};
 }
 async download(ref,ownerId,key){
  if(ownerId!==this.ownerId||ref?.storageBindingId!==this.bindingId||typeof ref.objectId!=='string'||!ref.objectId||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>MAX||!/^[a-f0-9]{64}$/.test(ref.sha256))throw Error('Invalid Memory reference or owner');
  const data=await this.client.getFile({storageBindingId:this.bindingId,assetId:ref.objectId});
  if(data?.assetId!==ref.objectId||data.contentType!==MIME||!(data.bytes instanceof Uint8Array))throw Error('Invalid Memory asset');
  const bytes=Buffer.from(data.bytes);
  if(bytes.length!==ref.size||digest(bytes)!==ref.sha256)throw Error('Memory digest mismatch');
  return restoreMemoryBackup(JSON.parse(bytes.toString('utf8')),ownerId,key);
 }
}
