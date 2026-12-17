import test from 'node:test';
import assert from 'node:assert/strict';
import {createGatewayHttp} from '../sdk/memory/gateway-http.mjs';
const url='https://gateway.example/api/memory/context';
const post=body=>new Request(url,{method:'POST',headers:{'content-type':'application/json'},body});
test('unconfigured gateway refuses context',async()=>{assert.equal((await createGatewayHttp()(post('{}'))).status,503);});
test('HTTP validates body and bounds request size',async()=>{const h=createGatewayHttp({gateway:async()=>{throw Error('unexpected');}});assert.equal((await h(post('{'))).status,400);assert.equal((await h(post('x'.repeat(16385)))).status,413);assert.equal((await h(new Request(url))).status,405);});
test('HTTP delivers context without caching and hides internal errors',async()=>{const body=JSON.stringify({request:{},credential:{}});const h=createGatewayHttp({gateway:async()=>({records:[]})});const res=await h(post(body));assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');assert.deepEqual(await res.json(),{records:[]});const denied=await createGatewayHttp({gateway:async()=>{throw Error('private details');}})(post(body));assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{error:'request denied'});});
