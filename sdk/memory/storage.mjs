import {open,readFile,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {sealVault,openVault} from './vault.mjs';
import {MemoryRepository} from './repository.mjs';
// Single writer, trusted local directory. Atomic replacement, not rollback protection.
export async function saveRepository(path,repo,key){
 const envelope=sealVault(repo.snapshot(),key);
 const temp=path+'.'+randomUUID()+'.tmp';
 let handle;
 try {
  handle=await open(temp,'wx',0o600);
  await handle.writeFile(JSON.stringify(envelope),'utf8');
  await handle.sync(); await handle.close(); handle=undefined;
  await rename(temp,path);
 } finally {if(handle)await handle.close(); await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
}
export async function loadRepository(path,ownerId,key){
 const envelope=JSON.parse(await readFile(path,'utf8'));
 return MemoryRepository.restore(openVault(envelope,key),ownerId);
}
