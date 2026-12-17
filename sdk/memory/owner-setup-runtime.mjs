import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setupOwnerLocalDirectory} from './owner-local-setup.mjs';
import {loadOwnerBinding,saveOwnerBinding} from './owner-binding-config.mjs';
import {connectOwnerIcp} from './owner-icp-connection.mjs';
import {bootstrapOwnerStorage} from './owner-storage-bootstrap.mjs';
export async function setupOwnerRuntime({directory,identity,endpoint,network,host,idlFactory,sdk,storageId,allowCreate=true}){
 const connection=await connectOwnerIcp({identity,endpoint,network,host,idlFactory,sdk});
 const {owner,actor,connector}=connection;
 const instances=await actor.getStorageInstance(storageId);
 const storage=instances?.[0]?.key;
 if(instances?.length!==1||!storage||storage.storageId!==storageId)throw Error('Selected storage instance unavailable');
 const providerOwner=(await actor.getStorageInfo()).owner.toText();
 const paths=await setupOwnerLocalDirectory(directory,{allowCreate});
 const configPath=join(directory,'binding.json');
 const previous=await loadOwnerBinding(configPath).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 const binding={storageBindingId:previous?.storageBindingId??randomUUID(),endpoint,providerOwner,caller:owner,storageOwner:owner,storageId,purpose:'owner',network,host};
 if(previous&&Object.keys(binding).some(k=>binding[k]!==previous[k]))throw Error('Existing binding differs; explicit migration required');
 const commands=await bootstrapOwnerStorage({sdk,binding,storage,connector,network,...paths});
 await saveOwnerBinding(configPath,binding);
 return {commands,paths,binding};
}
