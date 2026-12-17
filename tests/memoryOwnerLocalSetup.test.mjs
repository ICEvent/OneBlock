import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,stat,chmod,rm,unlink,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setupOwnerLocalDirectory} from '../sdk/memory/owner-local-setup.mjs';
test('setup creates private key once and preserves it on repeat',async()=>{
 const root=await mkdtemp(join(tmpdir(),'memory-setup-'));
 try{
  const dir=join(root,'memory');
  const first=await setupOwnerLocalDirectory(dir);
  const key=await readFile(first.keyPath);
  assert.equal(first.created,true);assert.equal(key.length,32);
  assert.equal((await stat(dir)).mode&0o777,0o700);
  assert.equal((await stat(first.keyPath)).mode&0o777,0o600);
  assert.equal((await setupOwnerLocalDirectory(dir)).created,false);
  assert.deepEqual(await readFile(first.keyPath),key);
  await chmod(first.keyPath,0o644);
  await assert.rejects(setupOwnerLocalDirectory(dir),/Unsafe or invalid/);
  await chmod(dir,0o755);
  await assert.rejects(setupOwnerLocalDirectory(dir),/Unsafe owner directory/);
 }finally{await rm(root,{recursive:true,force:true});}
});

for(const name of ['binding.json','reference.json','upload-intent.json','memory.json']){
 test('missing key with '+name+' fails closed',async()=>{
  const root=await mkdtemp(join(tmpdir(),'memory-key-loss-'));
  try{
   const paths=await setupOwnerLocalDirectory(root);
   await writeFile(join(root,name),'existing state',{mode:0o600});
   await unlink(paths.keyPath);
   await assert.rejects(setupOwnerLocalDirectory(root),/restore original key/);
   await assert.rejects(stat(paths.keyPath),{code:'ENOENT'});
   assert.equal(await readFile(join(root,name),'utf8'),'existing state');
  }finally{await rm(root,{recursive:true,force:true});}
 });
}
test('ordinary runtime never creates missing key',async()=>{
 const root=await mkdtemp(join(tmpdir(),'memory-reopen-'));
 try{
  await assert.rejects(setupOwnerLocalDirectory(root,{allowCreate:false}),/restore original key/);
  await assert.rejects(stat(join(root,'key.bin')),{code:'ENOENT'});
  const paths=await setupOwnerLocalDirectory(root);
  assert.equal((await setupOwnerLocalDirectory(root,{allowCreate:false})).created,false);
  await unlink(paths.keyPath);
  await assert.rejects(setupOwnerLocalDirectory(root,{allowCreate:false}),/restore original key/);
 }finally{await rm(root,{recursive:true,force:true});}
});
