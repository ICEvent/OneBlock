import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,chmod,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createOwnerLocalPorts} from '../sdk/memory/owner-local-ports.mjs';
test('owner local ports enforce private files and binding',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'owner-ports-'));
 try{
  const referencePath=join(dir,'ref'),keyPath=join(dir,'key');
  const ref={storageBindingId:'binding',objectId:'object',size:32,sha256:'a'.repeat(64)};
  await writeFile(referencePath,JSON.stringify(ref),{mode:0o600});
  await writeFile(keyPath,Buffer.alloc(32,7),{mode:0o600});
  const config={owner:'owner',bindingId:'binding',referencePath,keyPath};
  const ports=createOwnerLocalPorts(config);
  assert.deepEqual(await ports.resolveReference('owner'),ref);
  assert.deepEqual(await ports.resolveKey('owner'),Buffer.alloc(32,7));
  await assert.rejects(ports.resolveKey('other'),/Owner mismatch/);
  await assert.rejects(createOwnerLocalPorts({...config,bindingId:'other'}).resolveReference('owner'),/Invalid Memory reference/);
  await chmod(keyPath,0o644);
  await assert.rejects(ports.resolveKey('owner'),/Unsafe owner local file/);
  const alias=join(dir,'alias');await symlink(referencePath,alias);
  await assert.rejects(createOwnerLocalPorts({...config,referencePath:alias}).resolveReference('owner'));
 }finally{await rm(dir,{recursive:true,force:true});}
});
