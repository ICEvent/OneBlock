import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerContextProvider} from '../sdk/memory/context-provider.mjs';
import {createMemoryGateway} from '../sdk/memory/gateway.mjs';
const request={owner:'owner',namespace:'personal',maxRecords:1,query:''};
test('provider filters namespace, status and instructions',async()=>{
 const atom={id:'1',namespace:'personal',status:'active',kind:'fact',subject:'test',content:'allowed',revision:1};
 const provide=createOwnerContextProvider({loadRepository:async()=>({snapshot:()=>({ownerId:'owner'}),list:()=>[atom,{...atom,id:'2',namespace:'finance'},{...atom,id:'3',status:'forgotten'},{...atom,id:'4',kind:'instruction'}]})});
 assert.deepEqual((await provide({...request,maxRecords:10})).records.map(x=>x.id),['1']);
 await assert.rejects(provide({...request,owner:'other'}),/Owner mismatch/);
});
test('gateway denies oversized provider response and rechecks authorization',async()=>{
 let allowed=true;
 const ports={authenticate:async()=>'agent',authorize:async()=>allowed,audit:async()=>{allowed=false;}};
 const gateway=createMemoryGateway({...ports,provideContext:async()=>({records:[{content:'x'.repeat(16001)}]})});
 await assert.rejects(gateway(request,{}),/Invalid context response/);
 const valid=createMemoryGateway({...ports,provideContext:async scope=>{assert.deepEqual(scope,request);return {records:[]};}});
 await assert.rejects(valid(request,{}),/Access denied/);
});
