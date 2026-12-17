import {Actor,HttpAgent} from '@dfinity/agent';
import {Principal} from '@dfinity/principal';
export async function connectOwnerIcp({identity,endpoint,network,host,idlFactory,sdk}){
 if(!identity||typeof identity.getPrincipal!=='function'||typeof idlFactory!=='function'||typeof sdk?.agentConnector!=='function')throw Error('Explicit identity, IDL and SDK required');
 const owner=identity.getPrincipal().toText();
 if(owner==='2vxsx-fae')throw Error('Anonymous owner forbidden');
 if(Principal.fromText(endpoint).toText()!==endpoint)throw Error('Canonical endpoint required');
 const url=new URL(host);
 if(network==='ic'){
  if(url.origin!=='https://icp-api.io'||url.href!==url.origin+'/')throw Error('Explicit trusted mainnet host required');
 }else if(network==='local'){
  if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.href!==url.origin+'/')throw Error('Local loopback host required');
 }else throw Error('Unsupported network');
 const agent=new HttpAgent({host:url.origin,identity});
 if(network==='local')await agent.fetchRootKey();
 const actor=Actor.createActor(idlFactory,{agent,canisterId:endpoint});
 const connector=sdk.agentConnector(async()=>actor,{canisterIdOf:Actor.canisterIdOf,agentOf:Actor.agentOf});
 return {owner,actor,connector,endpoint,network};
}
