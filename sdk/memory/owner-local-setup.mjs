import {mkdir,lstat,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {randomBytes} from 'node:crypto';
// Explicit POSIX directory under a trusted parent. Never replace an existing key.
export async function setupOwnerLocalDirectory(directory,{allowCreate=true}={}){
 if(typeof directory!=='string'||!isAbsolute(directory))throw Error('Explicit absolute owner directory required');
 if(allowCreate)await mkdir(directory,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 const d=await lstat(directory);
 if(!d.isDirectory()||d.uid!==process.getuid()||(d.mode&0o077)!==0)throw Error('Unsafe owner directory');
 const keyPath=join(directory,'key.bin');
 let created=false;
 const existing=await lstat(keyPath).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 if(!existing){
  if(!allowCreate)throw Error('Memory key missing; restore original key');
  for(const name of ['binding.json','reference.json','upload-intent.json','memory.json']){
   const entry=await lstat(join(directory,name)).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
   if(entry)throw Error('Memory key missing; restore original key');
  }
 }
 if(!existing)try{
  const f=await open(keyPath,'wx',0o600);
  const key=randomBytes(32);
  try{await f.writeFile(key);await f.sync();created=true;}finally{key.fill(0);await f.close();}
 }catch(e){if(e.code!=='EEXIST')throw e;}
 const f=await open(keyPath,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const s=await f.stat();
  if(!s.isFile()||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size!==32)throw Error('Unsafe or invalid existing Memory key');
 }finally{await f.close();}
 const dir=await open(directory,'r');
 try{await dir.sync();}finally{await dir.close();}
 return {created,keyPath,referencePath:join(directory,'reference.json'),journalPath:join(directory,'upload-intent.json'),memoryPath:join(directory,'memory.json')};
}
