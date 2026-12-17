import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerContextRuntime} from '../sdk/memory/owner-context-runtime.mjs';
test('owner runtime filters restored backup and rejects foreign owner',async()=>{
 const key=Buffer.alloc(32,7);let used;
 const bridge={storageScope:{owner:'owner'},bindingId:'binding',async download(ref,owner,k){used=k;assert.deepEqual(k,key);return {repo:{snapshot:()=>({ownerId:owner}),list:()=>[{id:'1',namespace:'personal',status:'active',kind:'fact',subject:'test',content:'allowed',revision:1}]}};}};
 const provide=createOwnerContextRuntime({bridge,resolveReference:async()=>({storageBindingId:'binding'}),resolveKey:async()=>key});
 assert.equal((await provide({owner:'owner',namespace:'personal',maxRecords:1})).records[0].content,'allowed');
 assert.ok(used.every(x=>x===0));assert.ok(key.every(x=>x===7));
 await assert.rejects(provide({owner:'other',namespace:'personal',maxRecords:1}),/Owner mismatch/);
});

for(const fail of [false,true]){
 test('owned context key is cleared on '+(fail?'failure':'success'),async()=>{
  const key=Buffer.alloc(32,7);let used;
  const bridge={storageScope:{owner:'owner'},bindingId:'binding',async download(ref,owner,k){
   used=k;assert.deepEqual(k,key);
   if(fail)throw Error('offline');
   return {repo:{snapshot:()=>({ownerId:owner}),list:()=>[]}};
  }};
  const provide=createOwnerContextRuntime({bridge,resolveReference:async()=>({storageBindingId:'binding'}),resolveKey:async()=>key,ownsResolvedKey:true});
  const result=provide({owner:'owner',namespace:'personal',maxRecords:1});
  if(fail)await assert.rejects(result,/offline/);else await result;
  assert.ok(used.every(x=>x===0));assert.ok(key.every(x=>x===0));
 });
}
