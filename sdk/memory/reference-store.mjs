import {open,rename,unlink} from 'node:fs/promises';
import {dirname,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
// Single writer, trusted private POSIX directory. Replaying the same reference is safe.
export function createReferenceWriter({path,bindingId}){
 if(typeof path!=='string'||!isAbsolute(path)||typeof bindingId!=='string'||!bindingId)throw Error('Explicit reference destination required');
 return async function persistReference(ref){
  if(ref?.storageBindingId!==bindingId||typeof ref.objectId!=='string'||!ref.objectId||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>10485760||!/^[a-f0-9]{64}$/.test(ref.sha256))throw Error('Invalid Memory reference');
  const record={storageBindingId:bindingId,objectId:ref.objectId,size:ref.size,sha256:ref.sha256};
  const tmp=path+'.'+randomUUID()+'.tmp';
  try{
   const f=await open(tmp,'wx',0o600);
   try{await f.writeFile(JSON.stringify(record));await f.sync();}finally{await f.close();}
   await rename(tmp,path);
   const dir=await open(dirname(path),'r');
   try{await dir.sync();}finally{await dir.close();}
  }finally{await unlink(tmp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 };
}
