import {uploadMemoryWithJournal} from './sdk-upload-recovery.mjs';
import {createReferenceWriter} from './reference-store.mjs';
import {createOwnerContextRuntime} from './owner-context-runtime.mjs';
// Trusted local composition; no implicit network or identity selection.
export function createStorageCommands({bridge,network,journalPath,referencePath,resolveReference,resolveKey,ownsResolvedKey=false}){
 if(!bridge?.storageScope||typeof network!=='string'||!network||typeof journalPath!=='string'||journalPath===referencePath)throw Error('Explicit storage command configuration required');
 const scope=Object.freeze({...bridge.storageScope,network});
 const persistReference=createReferenceWriter({path:referencePath,bindingId:bridge.bindingId});
 const context=createOwnerContextRuntime({bridge,resolveReference,resolveKey,ownsResolvedKey});
 const upload=prepared=>uploadMemoryWithJournal({bridge,scope,path:journalPath,prepared,persistReference});
 async function withKey(fn){
  const key=await resolveKey(scope.owner);
  let copy;
  try{
   if(!(key instanceof Uint8Array)||key.length!==32)throw Error('Memory key unavailable');
   copy=Buffer.from(key);
   return await fn(copy);
  }finally{copy?.fill(0);if(ownsResolvedKey&&key instanceof Uint8Array)key.fill(0);}
 }
 return Object.freeze({
  status:()=>({...scope,storageBindingId:bridge.bindingId}),
  push:(repo,collections)=>withKey(key=>{
   if(repo.snapshot().ownerId!==scope.owner)throw Error('Owner mismatch');
   return upload(bridge.prepare(repo,collections,key));
  }),
  recover:()=>upload(),
  pull:()=>withKey(async key=>bridge.download(await resolveReference(scope.owner),scope.owner,key)),
  context:({namespace,query='',maxRecords=20})=>context({owner:scope.owner,namespace,query,maxRecords})
 });
}
