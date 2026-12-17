import {open,link,unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
const fields=['storageBindingId','endpoint','providerOwner','caller','storageOwner','storageId','purpose','network','host'];
function validate(value){
 if(!value||fields.some(k=>typeof value[k]!=='string'||!value[k].trim())||value.caller!==value.storageOwner||value.caller==='2vxsx-fae'||value.purpose!=='owner'||!['local','ic'].includes(value.network))throw Error('Invalid owner binding configuration');
 return Object.fromEntries(fields.map(k=>[k,value[k]]));
}
export async function loadOwnerBinding(path){
 if(!isAbsolute(path))throw Error('Absolute binding path required');
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const s=await f.stat();
  if(!s.isFile()||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size<1||s.size>8192)throw Error('Unsafe binding file');
  const b=Buffer.alloc(8193);
  const {bytesRead}=await f.read(b,0,b.length,0);
  if(bytesRead!==s.size)throw Error('Binding file changed');
  return validate(JSON.parse(b.subarray(0,bytesRead).toString('utf8')));
 }finally{await f.close();}
}
export async function saveOwnerBinding(path,value){
 if(!isAbsolute(path))throw Error('Absolute binding path required');
 const record=validate(value),tmp=path+'.'+randomUUID()+'.tmp';
 try{
  const f=await open(tmp,'wx',0o600);
  try{await f.writeFile(JSON.stringify(record));await f.sync();}finally{await f.close();}
  try{await link(tmp,path);}catch(e){
   if(e.code!=='EEXIST')throw e;
   const previous=await loadOwnerBinding(path);
   if(fields.some(k=>previous[k]!==record[k]))throw Error('Existing binding differs; explicit migration required');
  }
  const dir=await open(dirname(path),'r');
  try{await dir.sync();}finally{await dir.close();}
  return record;
 }finally{await unlink(tmp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
}
