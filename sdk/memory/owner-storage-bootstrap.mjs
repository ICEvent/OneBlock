import {connectMemoryObjects} from './connect-icestorage-sdk.mjs';
import {createOwnerLocalPorts} from './owner-local-ports.mjs';
import {createStorageCommands} from './storage-commands.mjs';
// Caller supplies an authenticated connector and explicitly selected Memory instance.
// No automatic identity export, endpoint selection or ordinary-storage fallback.
export async function bootstrapOwnerStorage({sdk,binding,storage,connector,network,referencePath,keyPath,journalPath}){
 if(!binding?.storageOwner||binding.caller!==binding.storageOwner||binding.purpose!=='owner')throw Error('Explicit owner binding required');
 if(typeof network!=='string'||!network.trim())throw Error('Explicit network required');
 const bridge=await connectMemoryObjects(sdk,binding,storage,connector);
 const ports=createOwnerLocalPorts({owner:binding.storageOwner,bindingId:binding.storageBindingId,referencePath,keyPath});
 return createStorageCommands({bridge,network,journalPath,referencePath,...ports});
}
