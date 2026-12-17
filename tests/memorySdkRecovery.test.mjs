import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,access,writeFile,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {uploadMemoryWithJournal} from '../sdk/memory/sdk-upload-recovery.mjs';
import {loadUploadIntent} from '../sdk/memory/upload-journal.mjs';
for(const failure of ['upload','reference']){
 test('SDK journal survives '+failure+' failure',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'memory-sdk-recovery-'));
  try{
   const path=join(dir,'intent'),scope={owner:'owner',storageId:'s',canisterId:'c',network:'local'};
   const prepared={bytes:Buffer.from('encrypted fixture'),requestId:'request'};
   const ref={objectId:'o',storageBindingId:'b'},calls=[];
   let fail=true;
   const bridge={ownerId:'owner',storageScope:{owner:'owner',storageId:'s',canisterId:'c'},async uploadPrepared(p){calls.push(p);if(fail&&failure==='upload')throw Error('interrupted');return ref;}};
   const persistReference=async r=>{assert.deepEqual(r,ref);if(fail&&failure==='reference')throw Error('interrupted');};
   const options={bridge,scope,path,persistReference};
   await assert.rejects(uploadMemoryWithJournal({...options,prepared}),/interrupted/);
   assert.deepEqual(await loadUploadIntent(path,scope),prepared);
   fail=false;
   assert.deepEqual(await uploadMemoryWithJournal(options),ref);
   assert.deepEqual(calls,[prepared,prepared]);
   await assert.rejects(access(path),{code:'ENOENT'});
  }finally{await rm(dir,{recursive:true,force:true});}
 });
}

test('foreign storage or canister cannot replay a journal',async()=>{
 const scope={owner:'owner',storageId:'s',canisterId:'c',network:'local'};
 for(const storageScope of [{...scope,storageId:'other'},{...scope,canisterId:'other'}]){
  const bridge={ownerId:'owner',storageScope,async uploadPrepared(){assert.fail('must not upload');}};
  await assert.rejects(uploadMemoryWithJournal({bridge,scope,path:'/unused',persistReference:async()=>{}}),/storage scope mismatch/);
 }
});

test('concurrent recovery of the same journal is rejected',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-sdk-lock-'));
 try{
  const path=join(dir,'intent'),scope={owner:'owner',storageId:'s',canisterId:'c',network:'local'};
  const prepared={bytes:Buffer.from('encrypted fixture'),requestId:'request'};
  let release,entered;
  const gate=new Promise(r=>{release=r;}),started=new Promise(r=>{entered=r;});
  const ref={objectId:'o',storageBindingId:'b'};
  const bridge={ownerId:'owner',storageScope:scope,async uploadPrepared(){entered();await gate;return ref;}};
  const options={bridge,scope,path,persistReference:async()=>{}};
  const first=uploadMemoryWithJournal({...options,prepared});
  await started;
  try{await assert.rejects(uploadMemoryWithJournal(options),/already running/);}
  finally{release();await first;}
  assert.deepEqual(await uploadMemoryWithJournal({...options,prepared}),ref);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('existing external lock blocks upload and is preserved',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-external-lock-'));
 try{
  const path=join(dir,'intent'),scope={owner:'owner',storageId:'s',canisterId:'c',network:'local'};
  await writeFile(path+'.lock','external writer',{mode:0o600});
  const bridge={ownerId:'owner',storageScope:scope,async uploadPrepared(){assert.fail('must not upload');}};
  await assert.rejects(uploadMemoryWithJournal({bridge,scope,path,prepared:{bytes:Buffer.from('x'),requestId:'x'},persistReference:async()=>{}}),/stale lock/);
  await access(path+'.lock');
  await assert.rejects(access(path),{code:'ENOENT'});
 }finally{await rm(dir,{recursive:true,force:true});}
});
