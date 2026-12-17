import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute} from 'node:path';
// POSIX owner-local files in a trusted private directory; no request-derived paths.
export function createOwnerLocalPorts({owner,bindingId,referencePath,keyPath}){
 if(!owner||!bindingId||![referencePath,keyPath].every(p=>typeof p==='string'&&isAbsolute(p)))throw Error('Explicit owner local paths required');
 async function read(path,max){
  const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
   const s=await f.stat();
   if(!s.isFile()||(s.mode&0o077)!==0||s.uid!==process.getuid()||s.size<1||s.size>max)throw Error('Unsafe owner local file');
   const bytes=Buffer.alloc(max+1);
   const {bytesRead}=await f.read(bytes,0,bytes.length,0);
   if(bytesRead!==s.size)throw Error('Owner local file changed');
   return bytes.subarray(0,bytesRead);
  }finally{await f.close();}
 }
 function check(requested){if(requested!==owner)throw Error('Owner mismatch');}
 return Object.freeze({
  ownsResolvedKey:true,
  async resolveReference(requested){
   check(requested);
   const ref=JSON.parse((await read(referencePath,4096)).toString('utf8'));
   if(ref.storageBindingId!==bindingId||typeof ref.objectId!=='string'||!ref.objectId||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>10485760||!/^[a-f0-9]{64}$/.test(ref.sha256))throw Error('Invalid Memory reference');
   return ref;
  },
  async resolveKey(requested){
   check(requested);
   const key=await read(keyPath,32);
   if(key.length!==32){key.fill(0);throw Error('Invalid Memory key');}
   return key;
  }
 });
}
