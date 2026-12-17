import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryStorageDiscovery} from '../sdk/memory/storage-binding.mjs';
test('typed memory discovery binds owner and version, never activates registry-only transport',async()=>{
 const instance={key:{owner:{principal:{toText:()=> 'owner'}},storageId:'ice-instance:1'},storageType:'ice.memory',typeVersion:1n};
 const type={id:'ice.memory',version:1n,dataPlaneReady:false};
 const actor={listStorageInstances:async()=>[instance,{...instance,storageType:'ice.general'}],getStorageInstance:async()=>[instance],getStorageType:async()=>[type],createStorageInstance:async(name,t)=>{assert.deepEqual(t,['ice.memory']);return {ok:instance};}};
 const d=new MemoryStorageDiscovery(actor,{owner:'owner',network:'ic',canisterId:'test'});
 assert.equal((await d.list()).length,1);
 const b=await d.create('My Memory');assert.equal(b.status,'pending');assert.equal(b.dataPlaneReady,false);assert.equal(b.typeVersion,'1');
 type.dataPlaneReady=true;assert.equal((await d.bind('ice-instance:1')).status,'pending');
 type.version=2n;await assert.rejects(()=>d.bind('ice-instance:1'),/mismatch/);
 type.version=1n;instance.key.owner.principal={toText:()=> 'other'};await assert.rejects(()=>d.bind('ice-instance:1'),/mismatch/);
});

test('current instance APIs do not imply specialized memory transport',async()=>{
 const actor={listStorageTypes:async()=>[{id:'ice.general',version:1n,dataPlaneReady:true},{id:'ice.memory',version:1n,dataPlaneReady:false}]};
 for(const method of ['beginStorageObjectUpload','listPendingStorageUploads','getObjectStorageKey','bindObjectToStorage','grantStorageAccess','revokeStorageAccess','listStorageObjects','readStorageObjectChunk','getStorageInstanceUsage','setStorageInstanceQuota','listStorageAccessAudit'])actor[method]=async()=>{throw Error('must not invoke');};
 const d=new MemoryStorageDiscovery(actor,{owner:'owner',network:'ic',canisterId:'test'});
 assert.deepEqual(await d.capabilities(),{memoryRegistered:true,memoryDataPlaneReady:false,memoryTypeVersion:'1',instanceScopedUpload:true,instanceObjectBinding:true,instanceAcl:true,instanceQuota:true,instanceAudit:true,memoryTransportReady:false});
});
