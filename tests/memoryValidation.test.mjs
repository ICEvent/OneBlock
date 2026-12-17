import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {EncryptedRepositoryStore} from '../sdk/memory/storage-adapter.mjs';
const proposal=()=>stageMemoryImport('Synthetic fixture',{ownerId:'owner',sourceId:'fixture'})[0];
test('reject invalid kinds, provenance and unexpected fields',()=>{const r=new MemoryRepository('owner'),a=proposal();for(const bad of [{...a,kind:'bad'},{...a,provenance:[{}]},{...a,namespace:''},{...a,extra:true}])assert.throws(()=>r.stage(bad));assert.ok(r.stage(a));});
test('storage adapter receives only encrypted data',async()=>{let blob;const store=new EncryptedRepositoryStore({read:async()=>blob,write:async v=>{blob=v;}}),r=new MemoryRepository('owner'),a=proposal(),key=randomBytes(32);r.stage(a);await store.save(r,key);assert.ok(!blob.includes(a.content));assert.deepEqual((await store.load('owner',key)).list(),r.list());});
