import {createOwnerContextProvider} from './context-provider.mjs';
// Owner-local only. The reference and key resolvers are trusted local ports.
// Never expose this provider directly as an unauthenticated HTTP endpoint.
export function createOwnerContextRuntime({bridge,resolveReference,resolveKey,ownsResolvedKey=false}){
 if(!bridge?.storageScope||typeof bridge.download!=='function'||typeof resolveReference!=='function'||typeof resolveKey!=='function')throw Error('Trusted owner runtime ports required');
 const owner=bridge.storageScope.owner;
 return createOwnerContextProvider({async loadRepository(requestedOwner){
  if(requestedOwner!==owner)throw Error('Owner mismatch');
  const ref=await resolveReference(owner);
  if(!ref||ref.storageBindingId!==bridge.bindingId)throw Error('Memory reference binding mismatch');
  const key=await resolveKey(owner);
  let localKey;
  try{
   if(!(key instanceof Uint8Array)||key.byteLength!==32)throw Error('Memory key unavailable');
   localKey=Buffer.from(key);
   const restored=await bridge.download(ref,owner,localKey);
   return restored.repo;
  }finally{localKey?.fill(0);if(ownsResolvedKey&&key instanceof Uint8Array)key.fill(0);}
 }});
}
