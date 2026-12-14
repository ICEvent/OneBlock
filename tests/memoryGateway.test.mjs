import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,randomBytes} from 'node:crypto';
import {createIcpMemoryGateway} from '../sdk/memory/gateway-icp.mjs';
import {signedRequestBytes} from '../sdk/memory/gateway-auth.mjs';
function fixture(){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 let key=publicKey.export({type:'spki',format:'der'}).subarray(-32),allowed=true;
 const seen=new Set(),audience='https://gateway.example',request={owner:'owner',namespace:'personal',maxRecords:1,query:''};
 const actor={async getAgentKey(p){return p.toText()==='agent'&&key?[key]:[];},async consumeGatewayNonce(o,a,n,op,count,k,h){const id=Buffer.from(h).toString('hex');if(!allowed||o.toText()!=='owner'||n!=='personal'||count>1n||!key?.equals(Buffer.from(k))||seen.has(id))return false;seen.add(id);return true;},async checkGatewayDelivery(o,a,n,op,count,k){return allowed&&!!key&&key.equals(Buffer.from(k));}};
 const repo={snapshot:()=>({ownerId:'owner'}),list:()=>[{id:'1',status:'active',namespace:'personal',kind:'fact',subject:'test',content:'synthetic',revision:1},{id:'2',status:'active',namespace:'finance',kind:'fact',subject:'private',content:'excluded',revision:1}]};
 let hook=()=>{};
 const gateway=createIcpMemoryGateway({actor,principal:s=>({toText:()=>s}),audience,loadRepository:async()=>repo,audit:async()=>hook()});
 function credential(overrides={}){const c={agent:'agent',issuedAt:Date.now(),nonce:randomBytes(16).toString('hex'),...overrides};return {...c,signature:sign(null,signedRequestBytes({audience,...request,...c}),privateKey).toString('hex')};}
 return {gateway,request,credential,revoke:()=>{allowed=false;},removeKey:()=>{key=null;},onAudit:f=>{hook=f;}};
}
test('gateway delivers only scoped records and rejects replay',async()=>{const f=fixture(),c=f.credential();const result=await f.gateway(f.request,c);assert.equal(result.records.length,1);assert.equal(result.records[0].content,'synthetic');await assert.rejects(f.gateway(f.request,c));});
test('gateway rejects tampering, unknown agent and expired signature',async()=>{const f=fixture();await assert.rejects(f.gateway({...f.request,namespace:'finance'},f.credential()));await assert.rejects(f.gateway(f.request,f.credential({agent:'other'})));await assert.rejects(f.gateway(f.request,f.credential({issuedAt:Date.now()-120000})));});
test('concurrent replay allows at most one delivery',async()=>{const f=fixture(),c=f.credential();const results=await Promise.allSettled([f.gateway(f.request,c),f.gateway(f.request,c)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);});
test('grant or key revocation during audit prevents delivery',async()=>{for(const action of ['revoke','removeKey']){const f=fixture();f.onAudit(f[action]);await assert.rejects(f.gateway(f.request,f.credential()));}});
