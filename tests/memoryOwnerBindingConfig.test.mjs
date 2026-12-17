import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,stat,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {saveOwnerBinding,loadOwnerBinding} from '../sdk/memory/owner-binding-config.mjs';
test('binding persists without replacing existing scope',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'owner-binding-'));
 try{
  const path=join(dir,'binding.json');
  const binding={storageBindingId:'b',endpoint:'c',providerOwner:'p',caller:'o',storageOwner:'o',storageId:'s',purpose:'owner',network:'local',host:'http://127.0.0.1:8511'};
  await saveOwnerBinding(path,{...binding,privateKey:'not persisted'});
  assert.deepEqual(await loadOwnerBinding(path),binding);
  assert.equal((await stat(path)).mode&0o777,0o600);
  await saveOwnerBinding(path,binding);
  await assert.rejects(saveOwnerBinding(path,{...binding,storageId:'other'}),/migration required/);
  await assert.rejects(saveOwnerBinding(path,{...binding,caller:'foreign'}),/Invalid owner/);
  assert.deepEqual(await loadOwnerBinding(path),binding);
  await chmod(path,0o644);
  await assert.rejects(loadOwnerBinding(path),/Unsafe binding/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
