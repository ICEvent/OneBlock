import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverOwnerStorage} from '../sdk/memory/discover-owner-storage.mjs';
test('discovery requires ready Memory v1 and exact owner instance',async()=>{
 const key={storageId:'s',owner:{principal:{toText:()=>'owner'}}};
 let type={id:'ice.memory',version:1n,dataPlaneReady:true};
 let instance={key,storageType:'ice.memory',typeVersion:1n};
 const actor={getStorageType:async()=>[type],getStorageInstance:async()=>[instance]};
 const args={actor,owner:'owner',storageId:'s'};
 assert.equal(await discoverOwnerStorage(args),key);
 await assert.rejects(discoverOwnerStorage({...args,owner:'foreign'}),/instance mismatch/);
 await assert.rejects(discoverOwnerStorage({...args,storageId:'other'}),/instance mismatch/);
 type={...type,dataPlaneReady:false};
 await assert.rejects(discoverOwnerStorage(args),/unavailable/);
 type={...type,dataPlaneReady:true};
 instance={...instance,storageType:'ice.general'};
 await assert.rejects(discoverOwnerStorage(args),/instance mismatch/);
});
