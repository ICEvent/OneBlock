import {createPublicKey,verify,createHash} from 'node:crypto';
export function signedRequestBytes({audience,agent,owner,namespace,maxRecords,query='',issuedAt,nonce}){
 return Buffer.from(JSON.stringify(['oneblock-memory-request-v1',audience,agent,owner,namespace,maxRecords,query,issuedAt,nonce]));
}
// resolveKey must return an independently enrolled Ed25519 public key for the agent.
// consumeNonce must atomically reserve a nonce across all gateway instances.
export function createGatewayAuthenticator({audience,resolveKey,consumeNonce,clock=Date.now}){
 if(typeof audience!=='string'||!audience||typeof resolveKey!=='function'||typeof consumeNonce!=='function')throw Error('Authentication configuration required');
 return async function authenticate(request,credential){
  const {agent,issuedAt,nonce,signature}=credential??{};
  const {owner,namespace,maxRecords,query=''}=request??{};
  if(typeof agent!=='string'||!agent||agent.length>128||agent==='2vxsx-fae'||typeof owner!=='string'||owner.length>128||typeof namespace!=='string'||namespace.length>128||!Number.isSafeInteger(maxRecords)||maxRecords<1||maxRecords>100||typeof query!=='string'||query.length>1024||!Number.isSafeInteger(issuedAt)||Math.abs(clock()-issuedAt)>60000||typeof nonce!=='string'||!/^[a-f0-9]{32,64}$/.test(nonce)||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))throw Error('Access denied');
  const enrolled=await resolveKey(agent);
  if(!enrolled)throw Error('Access denied');
  const key=createPublicKey(enrolled);
  if(key.asymmetricKeyType!=='ed25519'||!verify(null,signedRequestBytes({audience,agent,owner,namespace,maxRecords,query,issuedAt,nonce}),key,Buffer.from(signature,'hex')))throw Error('Access denied');
  if(Math.abs(clock()-issuedAt)>60000)throw Error('Access denied');
  const replayKey=createHash('sha256').update(JSON.stringify([audience,agent,nonce])).digest('hex');
  if(await consumeNonce(replayKey,issuedAt+60001,{agent,owner,namespace,maxRecords,query,enrolled})!==true)throw Error('Access denied');
  return agent;
 };
}
