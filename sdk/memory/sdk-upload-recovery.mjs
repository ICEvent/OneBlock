import {resolve} from 'node:path';
const active=new Set();
import {saveUploadIntent,loadUploadIntent,clearUploadIntent} from './upload-journal.mjs';
// persistReference must durably and idempotently commit the reference before returning.
// A failed transfer or reference commit deliberately retains the original intent.
export async function uploadMemoryWithJournal({bridge,scope,path,prepared,persistReference}){
 if(typeof persistReference!=='function')throw Error('Durable reference writer required');
 if(scope?.owner!==bridge.ownerId)throw Error('Upload owner mismatch');
 if(!bridge.storageScope||!['owner','storageId','canisterId'].every(k=>typeof scope[k]==='string'&&scope[k].length&&scope[k]===bridge.storageScope[k]))throw Error('Upload storage scope mismatch');
 const journal=resolve(path);
 if(active.has(journal))throw Error('Upload recovery already running');
 active.add(journal);
 try{
  if(prepared)await saveUploadIntent(journal,scope,prepared);
  const intent=await loadUploadIntent(journal,scope);
  const ref=await bridge.uploadPrepared(intent);
  await persistReference(ref);
  await clearUploadIntent(journal);
  return ref;
 }finally{active.delete(journal);}
}
