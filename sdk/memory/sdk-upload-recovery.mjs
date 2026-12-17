import {resolve,dirname,basename,join} from 'node:path';
import {realpath,open,unlink} from 'node:fs/promises';
const active=new Set();
import {saveUploadIntent,loadUploadIntent,clearUploadIntent} from './upload-journal.mjs';
// persistReference must durably and idempotently commit the reference before returning.
// A failed transfer or reference commit deliberately retains the original intent.
export async function uploadMemoryWithJournal({bridge,scope,path,prepared,persistReference}){
 if(typeof persistReference!=='function')throw Error('Durable reference writer required');
 if(scope?.owner!==bridge.ownerId)throw Error('Upload owner mismatch');
 if(!bridge.storageScope||!['owner','storageId','canisterId'].every(k=>typeof scope[k]==='string'&&scope[k].length&&scope[k]===bridge.storageScope[k]))throw Error('Upload storage scope mismatch');
 const absolute=resolve(path);
 const journal=join(await realpath(dirname(absolute)),basename(absolute));
 if(active.has(journal))throw Error('Upload recovery already running');
 active.add(journal);
 const lockPath=journal+'.lock';
 let lock;
 try{
  lock=await open(lockPath,'wx',0o600).catch(e=>{if(e.code==='EEXIST')throw Error('Upload recovery already running or stale lock; verify writer stopped before manual removal');throw e;});
  await lock.writeFile(String(process.pid));
  await lock.sync();
  if(prepared)await saveUploadIntent(journal,scope,prepared);
  const intent=await loadUploadIntent(journal,scope);
  const ref=await bridge.uploadPrepared(intent);
  await persistReference(ref);
  await clearUploadIntent(journal);
  return ref;
 }finally{
  try{if(lock){try{await lock.close();}finally{await unlink(lockPath);}}}finally{active.delete(journal);}
 }
}
