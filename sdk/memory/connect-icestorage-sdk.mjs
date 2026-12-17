import {SDKMemoryObjects} from './sdk-icestorage.mjs';
// SDK is injected from a locally built, reviewed package. No network import,
// implicit ordinary fallback, or server-held owner credential.
export async function connectMemoryObjects(sdk,binding,storage,connector){
 if(typeof sdk?.connectMemoryOwner!=='function')throw Error('Memory-capable ICEStorage SDK required');
 if(binding?.caller!==binding?.storageOwner||binding?.purpose!=='owner')throw Error('Explicit Memory owner binding required');
 const client=await sdk.connectMemoryOwner(binding,storage,connector);
 if(client.storageBindingId!==binding.storageBindingId)throw Error('Memory SDK binding mismatch');
 const bridge=new SDKMemoryObjects(client,binding.storageOwner);
 Object.defineProperty(bridge,'storageScope',{value:Object.freeze({owner:binding.storageOwner,storageId:binding.storageId,canisterId:binding.endpoint}),enumerable:true});
 return bridge;
}
