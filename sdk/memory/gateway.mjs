import {buildContext} from './context.mjs';
// All ports are trusted server-side implementations, never request-supplied.
export function createMemoryGateway({authenticate,authorize,loadRepository,audit}){
 if(![authenticate,authorize,loadRepository,audit].every(f=>typeof f==='function'))throw Error('Gateway ports required');
 return async function context(request,credential){
  const {owner,namespace,maxRecords,query=''}=request??{};
  if(typeof owner!=='string'||!owner||typeof namespace!=='string'||!namespace||namespace==='*'||!Number.isSafeInteger(maxRecords)||maxRecords<1||maxRecords>100||typeof query!=='string'||query.length>1024)throw Error('Invalid request');
  const agent=await authenticate({owner,namespace,maxRecords,query},credential);
  if(typeof agent!=='string'||!agent||agent==='2vxsx-fae')throw Error('Access denied');
  const scope=Object.freeze({owner,agent,namespace,operation:query?'search':'read',requestedRecords:maxRecords});
  const allowed=async()=>{if(await authorize(scope)!==true)throw Error('Access denied');};
  await allowed();
  const repo=await loadRepository(owner);
  if(repo.snapshot().ownerId!==owner)throw Error('Access denied');
  const result=buildContext(repo,{namespaces:[namespace],query,maxRecords,maxBytes:16000});
  await audit({...scope,returnedRecords:result.records.length});
  await allowed();
  return result;
 };
}
