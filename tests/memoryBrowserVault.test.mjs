import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {sealVault,openVault} from '../sdk/memory/vault.mjs';
import {sealBrowserVault,openBrowserVault} from '../sdk/memory/browser-vault.mjs';
test('browser and Node vault envelopes interoperate', async () => {
 const key=randomBytes(32), snapshot={owner:'test',content:'记忆 🌲',large:'x'.repeat(600000)};
 const envelope=await sealBrowserVault(snapshot,key);
 assert.deepEqual(openVault(envelope,key),snapshot);
 assert.deepEqual(await openBrowserVault(sealVault(snapshot,key),key),snapshot);
 assert.notEqual((await sealBrowserVault(snapshot,key)).iv,envelope.iv);
 await assert.rejects(openBrowserVault(envelope,randomBytes(32)));
 const tag=Buffer.from(envelope.tag,'base64');tag[0]^=1;
 await assert.rejects(openBrowserVault({...envelope,tag:tag.toString('base64')},key));
 await assert.rejects(sealBrowserVault(snapshot,new Uint8Array(31)));
});
