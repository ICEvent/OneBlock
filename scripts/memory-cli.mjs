import {readFile,writeFile,rename,unlink,open} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {MemoryRepository} from '../sdk/memory/repository.mjs';
import {MemoryCollections} from '../sdk/memory/collections.mjs';
import {createMemoryBackup,restoreMemoryBackup} from '../sdk/memory/backup.mjs';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
import {buildContext} from '../sdk/memory/context.mjs';
import {exportPortable} from '../sdk/memory/portable.mjs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {isAbsolute,join} from 'node:path';
import {loadOwnerBinding} from '../sdk/memory/owner-binding-config.mjs';
const runtimeDefault=fileURLToPath(new URL('./memory-owner-runtime.mjs',import.meta.url));
const [cmd,...args]=process.argv.slice(2);
const help='Commands: init, import FILE SOURCE [NAMESPACE] [text|json|markdown], list, review ID REV accept|reject, search NAMESPACE QUERY, history ID, forget ID REV, collection-create NAME, collection-add COLLECTION ID, collections, backup FILE, restore FILE, export NAMESPACE FILE, storage setup|status|push|pull|recover|context';
async function main(){
 if(!cmd||cmd==='help'){console.log(help);return;}
 if(cmd==='storage'&&args[0]==='setup'){
  const {runStorageSetup}=await import('./memory-storage-setup.mjs');
  console.log(JSON.stringify(await runStorageSetup((process.env.ONEBLOCK_STORAGE_RUNTIME??(process.env.ONEBLOCK_OWNER_CONFIG?runtimeDefault:undefined))),null,2));return;
 }
 let path=process.env.ONEBLOCK_MEMORY_FILE,owner=process.env.ONEBLOCK_MEMORY_OWNER,keyPath=process.env.ONEBLOCK_MEMORY_KEY_FILE;
 if(process.env.ONEBLOCK_OWNER_CONFIG){
  const config=JSON.parse(await readFile(process.env.ONEBLOCK_OWNER_CONFIG,'utf8'));
  if(!isAbsolute(config.directory))throw Error('Absolute owner directory required');
  const binding=await loadOwnerBinding(join(config.directory,'binding.json'));
  if(owner&&owner!==binding.storageOwner)throw Error('Configured owner mismatch');
  owner=binding.storageOwner;
  const configuredPath=join(config.directory,'memory.json'),configuredKey=join(config.directory,'key.bin');
  if((path&&path!==configuredPath)||(keyPath&&keyPath!==configuredKey))throw Error('Configured memory or key path mismatch');
  path=configuredPath;
  keyPath=configuredKey;
 }
 const out=v=>console.log(JSON.stringify(v,null,2));
 if(cmd==='storage'&&args[0]==='status'){
  if(!owner)throw Error('Set ONEBLOCK_MEMORY_OWNER');
  const runtimePath=(process.env.ONEBLOCK_STORAGE_RUNTIME??(process.env.ONEBLOCK_OWNER_CONFIG?runtimeDefault:undefined));
  if(!runtimePath||!isAbsolute(runtimePath))throw Error('Set ONEBLOCK_STORAGE_RUNTIME to a trusted absolute local module path');
  const runtime=await import(pathToFileURL(runtimePath).href);
  const commands=await runtime.createCommands({owner});
  const status=commands.status();
  if(status.owner!==owner)throw Error('Storage runtime owner mismatch');
  out(status);return;
 }
 if(!path||!owner||!keyPath)throw Error('Set ONEBLOCK_MEMORY_FILE, ONEBLOCK_MEMORY_OWNER and ONEBLOCK_MEMORY_KEY_FILE');
 const key=await readFile(keyPath);if(key.length!==32)throw Error('Key file must contain 32 raw bytes');
 const encode=(r,c)=>JSON.stringify(createMemoryBackup(r,c,key));
 const load=async p=>restoreMemoryBackup(JSON.parse(await readFile(p,'utf8')),owner,key);
 const exclusive=async(p,data)=>writeFile(p,data,{flag:'wx',mode:0o600});
 const save=async(r,c)=>{const tmp=path+'.'+randomUUID()+'.tmp';let h;try{h=await open(tmp,'wx',0o600);await h.writeFile(encode(r,c));await h.sync();await h.close();h=undefined;await rename(tmp,path);}finally{if(h)await h.close();await unlink(tmp).catch(e=>{if(e.code!=='ENOENT')throw e;});}};
 if(cmd==='storage'){
  const runtimePath=(process.env.ONEBLOCK_STORAGE_RUNTIME??(process.env.ONEBLOCK_OWNER_CONFIG?runtimeDefault:undefined));
  if(!runtimePath||!isAbsolute(runtimePath))throw Error('Set ONEBLOCK_STORAGE_RUNTIME to a trusted absolute local module path');
  const runtime=await import(pathToFileURL(runtimePath).href);
  const commands=await runtime.createCommands({owner});
  if(commands.status().owner!==owner)throw Error('Storage runtime owner mismatch');
  switch(args[0]){
   case 'status':out(commands.status());return;
   case 'push':{const {repo,collections}=await load(path);out(await commands.push(repo,collections));return;}
   case 'recover':out(await commands.recover());return;
   case 'pull':{const {repo,collections}=await commands.pull();await exclusive(path,encode(repo,collections));return;}
   case 'context':out(await commands.context({namespace:args[1],query:args.slice(2).join(' ')}));return;
   default:throw Error(help);
  }
 }
 if(cmd==='init'){const r=new MemoryRepository(owner);await exclusive(path,encode(r,new MemoryCollections(r)));return;}
 if(cmd==='restore'){const {repo,collections}=await load(args[0]);await exclusive(path,encode(repo,collections));return;}
 const {repo:r,collections:c}=await load(path);
 switch(cmd){
 case 'import':{const [file,sourceId,namespace='personal',format='text']=args;const atoms=stageMemoryImport(await readFile(file,'utf8'),{ownerId:owner,sourceId,namespace,format});let staged=0;for(const a of atoms)if(r.stage(a))staged++;await save(r,c);out({staged});break;}
 case 'list':out(r.list());break;
 case 'review':{if(!['accept','reject'].includes(args[2]))throw Error('Expected accept or reject');r.review(args[0],Number(args[1]),args[2]==='accept');await save(r,c);break;}
 case 'search':out(buildContext(r,{namespaces:[args[0]],query:args.slice(1).join(' ')}));break;
 case 'history':out(r.history(args[0]));break;
 case 'forget':r.forget(args[0],Number(args[1]));await save(r,c);break;
 case 'collection-create':{const id=c.create(args.join(' '));await save(r,c);out({id});break;}
 case 'collection-add':c.add(args[0],args[1]);await save(r,c);break;
 case 'collections':out(c.list());break;
 case 'backup':await exclusive(args[0],encode(r,c));break;
 case 'export':await exclusive(args[1],JSON.stringify(exportPortable(r,{namespaces:[args[0]],collections:c}),null,2));break;
 default:throw Error(help);
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
