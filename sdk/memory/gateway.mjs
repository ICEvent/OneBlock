import {createOwnerContextProvider} from './context-provider.mjs';
// All ports are trusted server-side implementations, never request-supplied.
export function createMemoryGateway({authenticate,authorize,loadRepository,provideContext,audit}){
 const provider=provideContext??createOwnerContextProvider({loadRepository});
 if(![authenticate,authorize,provider,audit].every(f=>typeof f==='function'))throw Error('Gateway ports required');
 return async function context(request,credential){
  const {owner,namespace,maxRecords,query=''}=request??{};
  if(typeof owner!=='string'||!owner||typeof namespace!=='string'||!namespace||namespace==='*'||!Number.isSafeInteger(maxRecords)||maxRecords<1||maxRecords>100||typeof query!=='string'||query.length>1024)throw Error('Invalid request');
  const agent=await authenticate({owner,namespace,maxRecords,query},credential);
  if(typeof agent!=='string'||!agent||agent==='2vxsx-fae')throw Error('Access denied');
  const scope=Object.freeze({owner,agent,namespace,operation:query?'search':'read',requestedRecords:maxRecords});
  const allowed=async()=>{if(await authorize(scope)!==true)throw Error('Access denied');};
  await allowed();
  const result=await provider({owner,namespace,query,maxRecords});
  if(!Array.isArray(result?.records)||result.records.length>maxRecords||Buffer.byteLength(JSON.stringify(result))>16000)throw Error('Invalid context response');
  await audit({...scope,returnedRecords:result.records.length});
  await allowed();
  return result;
 };
}
