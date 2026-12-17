import {buildContext} from './context.mjs';
// Runs in a trusted owner-side runtime, not an untrusted public gateway.
// loadRepository must resolve only the authenticated owner's repository.
export function createOwnerContextProvider({loadRepository}){
 if(typeof loadRepository!=='function')throw Error('Owner repository provider required');
 return async function provide({owner,namespace,query='',maxRecords}){
  if(typeof owner!=='string'||!owner||typeof namespace!=='string'||!namespace||namespace==='*')throw Error('Explicit context scope required');
  const repo=await loadRepository(owner);
  if(repo.snapshot().ownerId!==owner)throw Error('Owner mismatch');
  return buildContext(repo,{namespaces:[namespace],query,maxRecords,maxBytes:16000});
 };
}
