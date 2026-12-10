import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {sealVault,openVault} from '../sdk/memory/vault.mjs';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
const proposal=()=>stageMemoryImport('Synthetic example',{ownerId:'owner',sourceId:'fixture'})[0];
test('review and encrypted restore',()=>{const r=new MemoryRepository('owner'),a=proposal(),k=randomBytes(32);assert.ok(r.stage(a));r.review(a.id,1,true);const e=sealVault(r.snapshot(),k);assert.ok(!JSON.stringify(e).includes(a.content));assert.deepEqual(MemoryRepository.restore(openVault(e,k),'owner').list(),r.list());assert.throws(()=>openVault(e,randomBytes(32)));assert.throws(()=>openVault({...e,tag:Buffer.alloc(16).toString('base64')},k));});
test('owner isolation, stale revision and suppression',()=>{const r=new MemoryRepository('owner'),a=proposal();assert.throws(()=>r.stage({...a,ownerId:'other'}));r.stage(a);assert.equal(r.stage(proposal()),false);assert.throws(()=>r.review(a.id,2,true));r.forget(a.id,1);assert.equal(MemoryRepository.restore(r.snapshot(),'owner').stage(proposal()),false);});
