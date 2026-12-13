import {createPublicKey} from 'node:crypto';
import {createGatewayAuthenticator} from './gateway-auth.mjs';
import {createMemoryGateway} from './gateway.mjs';
const prefix=Buffer.from('302a300506032b6570032100','hex');
const operation=q=>q?'search':'read';
// actor must use the explicitly selected gateway identity and trusted registry endpoint.
// principal parses canonical principal text using the ICP SDK.
export function createIcpMemoryGateway({actor,principal,audience,loadRepository,audit}){
 const parse=s=>{const p=principal(s);if(p.toText()!==s)throw Error('Invalid principal');return p;};
 return async function handle(request,credential){
 let authenticatedKey;
 const authenticate=createGatewayAuthenticator({
  audience,
  async resolveKey(agent){
   const result=await actor.getAgentKey(parse(agent));
   if(result.length!==1||result[0].length!==32)return null;
   return createPublicKey({key:Buffer.concat([prefix,Buffer.from(result[0])]),format:'der',type:'spki'}).export({format:'pem',type:'spki'});
  },
  async consumeNonce(hash,expiresAt,s){
   const raw=createPublicKey(s.enrolled).export({format:'der',type:'spki'}).subarray(-32);
   authenticatedKey=Buffer.from(raw);
   return actor.consumeGatewayNonce(parse(s.owner),parse(s.agent),s.namespace,{[operation(s.query)]:null},BigInt(s.maxRecords),raw,Buffer.from(hash,'hex'),BigInt(expiresAt)*1000000n);
  }
 });
 const gateway=createMemoryGateway({authenticate,loadRepository,audit,
  async authorize(s){
   const current=await actor.getAgentKey(parse(s.agent));
   if(!authenticatedKey||current.length!==1||!authenticatedKey.equals(Buffer.from(current[0])))return false;
   return actor.checkGatewayGrant(parse(s.owner),parse(s.agent),s.namespace,{[s.operation]:null},BigInt(s.requestedRecords));
  }
 });
 return gateway(request,credential);
 };
}
