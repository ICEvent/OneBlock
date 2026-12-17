import test from 'node:test';
import assert from 'node:assert/strict';
import {createGatewayRuntime} from '../sdk/memory/gateway-runtime.mjs';
const req=(path,options)=>new Request('https://gateway.example'+path,options);
test('unconfigured runtime advertises no context and rejects access',async()=>{
 const handle=createGatewayRuntime();
 assert.equal((await (await handle(req('/api/health'))).json()).configured,false);
 assert.equal((await (await handle(req('/api/memory/discover'))).json()).context,false);
 assert.equal((await handle(req('/api/memory/context',{method:'POST'}))).status,503);
});
test('incomplete trusted ports fail initialization',()=>{
 assert.throws(()=>createGatewayRuntime({}),/Incomplete/);
});
test('configured runtime rejects unauthenticated request before repository access',async()=>{
 const actor={async getAgentKey(){return [];},async consumeGatewayNonce(){assert.fail('must not consume');},async checkGatewayDelivery(){assert.fail('must not authorize');}};
 const handle=createGatewayRuntime({actor,principal:s=>({toText:()=>s}),audience:'gateway',loadRepository:async()=>assert.fail('must not load'),audit:async()=>assert.fail('must not audit')});
 assert.equal((await (await handle(req('/api/health'))).json()).configured,true);
 const response=await handle(req('/api/memory/context',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({request:{owner:'owner',namespace:'personal',maxRecords:1},credential:{}})}));
 assert.equal(response.status,403);
});
