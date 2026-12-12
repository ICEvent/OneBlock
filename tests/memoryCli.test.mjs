import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
test('CLI encrypted import review collection backup restore forget',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-cli-'));
 try{
 const vault=join(dir,'vault'),key=join(dir,'key'),input=join(dir,'input'),backup=join(dir,'backup'),restored=join(dir,'restored');
 await writeFile(key,randomBytes(32),{mode:0o600});await writeFile(input,'Synthetic CLI fixture');
 const env={...process.env,ONEBLOCK_MEMORY_FILE:vault,ONEBLOCK_MEMORY_OWNER:'owner',ONEBLOCK_MEMORY_KEY_FILE:key};
 const run=(...args)=>execFileSync(process.execPath,['scripts/memory-cli.mjs',...args],{env,encoding:'utf8'});
 run('init');run('import',input,'fixture');const [a]=JSON.parse(run('list'));
 assert.equal(a.status,'proposed');run('review',a.id,'1','accept');
 const {id}=JSON.parse(run('collection-create','Example'));run('collection-add',id,a.id);
 assert.equal(JSON.parse(run('search','personal','fixture')).records.length,1);
 assert.ok(!(await readFile(vault,'utf8')).includes(a.content));
 run('backup',backup);env.ONEBLOCK_MEMORY_FILE=restored;run('restore',backup);
 assert.equal(JSON.parse(run('collections'))[0].atomIds[0],a.id);
 run('forget',a.id,'2');assert.equal(JSON.parse(run('list')).length,0);
 assert.equal(JSON.parse(run('import',input,'fixture')).staged,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
