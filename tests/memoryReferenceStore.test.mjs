import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,stat,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createReferenceWriter} from '../sdk/memory/reference-store.mjs';
import {uploadMemoryWithJournal} from '../sdk/memory/sdk-upload-recovery.mjs';
test('journal commits private reference before cleanup and rejects foreign binding',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-reference-'));
 try{
  const path=join(dir,'reference.json'),journal=join(dir,'intent.json');
  const scope={owner:'owner',storageId:'storage',canisterId:'canister',network:'local'};
  const ref={storageBindingId:'binding',objectId:'object',size:3,sha256:'a'.repeat(64)};
  const persistReference=createReferenceWriter({path,bindingId:'binding'});
  const bridge={ownerId:'owner',storageScope:scope,async uploadPrepared(){return ref;}};
  await uploadMemoryWithJournal({bridge,scope,path:journal,prepared:{bytes:Buffer.from('abc'),requestId:'request'},persistReference});
  assert.deepEqual(JSON.parse(await readFile(path,'utf8')),ref);
  assert.equal((await stat(path)).mode&0o777,0o600);
  await assert.rejects(access(journal),{code:'ENOENT'});
  await persistReference(ref);
  await assert.rejects(persistReference({...ref,storageBindingId:'foreign'}),/Invalid Memory reference/);
  assert.deepEqual(JSON.parse(await readFile(path,'utf8')),ref);
 }finally{await rm(dir,{recursive:true,force:true});}
});
