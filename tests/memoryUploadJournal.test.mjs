import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {saveUploadIntent,loadUploadIntent,clearUploadIntent} from '../sdk/memory/upload-journal.mjs';
const endpoint={owner:'owner',storageId:'ice-instance:1',canisterId:'test-canister',network:'local'};
async function fixture(t){const dir=await mkdtemp(join(tmpdir(),'memory-journal-'));t.after(()=>rm(dir,{recursive:true,force:true}));return join(dir,'intent.json');}
test('journal restores exact encrypted bytes and request ID without key',async t=>{
 const path=await fixture(t),p={bytes:randomBytes(800924),requestId:'request-1',key:randomBytes(32)};
 await saveUploadIntent(path,endpoint,p);
 assert.deepEqual(await loadUploadIntent(path,endpoint),{bytes:p.bytes,requestId:p.requestId});
 assert.equal(Object.hasOwn(JSON.parse(await readFile(path,'utf8')),'key'),false);
 assert.equal((await stat(path)).mode&0o777,0o600);
 await clearUploadIntent(path);
 await assert.rejects(()=>loadUploadIntent(path,endpoint),{code:'ENOENT'});
});
test('journal rejects every mismatched scope and refuses overwrite',async t=>{
 const path=await fixture(t),p={bytes:randomBytes(32),requestId:'request-2'};
 await saveUploadIntent(path,endpoint,p);
 for(const k of Object.keys(endpoint))await assert.rejects(()=>loadUploadIntent(path,{...endpoint,[k]:'different'}),/scope mismatch/);
 await assert.rejects(()=>saveUploadIntent(path,endpoint,{...p,requestId:'other'}),{code:'EEXIST'});
 assert.deepEqual(await loadUploadIntent(path,endpoint),p);
});
test('journal rejects damaged payload and invalid intent',async t=>{
 const path=await fixture(t);
 await assert.rejects(()=>saveUploadIntent(path,endpoint,{bytes:Buffer.alloc(0),requestId:'x'}),/Invalid prepared/);
 await saveUploadIntent(path,endpoint,{bytes:randomBytes(32),requestId:'x'});
 const r=JSON.parse(await readFile(path,'utf8'));r.bytes=Buffer.alloc(32).toString('base64');
 await writeFile(path,JSON.stringify(r));
 await assert.rejects(()=>loadUploadIntent(path,endpoint),/digest mismatch/);
 await writeFile(path,'{');
 await assert.rejects(()=>loadUploadIntent(path,endpoint),SyntaxError);
});
