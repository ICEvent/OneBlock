import {readFile,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,resolve,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Ed25519KeyIdentity} from '@dfinity/identity';
import {loadOwnerBinding} from '../sdk/memory/owner-binding-config.mjs';
import {setupOwnerRuntime} from '../sdk/memory/owner-setup-runtime.mjs';
export async function createSetupOptions(){
 const {ONEBLOCK_OWNER_CONFIG:configPath,ICESTORAGE_ROOT:root}=process.env;
 if(!configPath||!isAbsolute(configPath)||!root||!isAbsolute(root))throw Error('Set absolute ONEBLOCK_OWNER_CONFIG and ICESTORAGE_ROOT');
 const config=JSON.parse(await readFile(configPath,'utf8'));
 if(!isAbsolute(config.directory)||!isAbsolute(config.identityPath))throw Error('Absolute directory and identityPath required');
 const f=await open(config.identityPath,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let identity;
 try{
  const s=await f.stat();
  if(!s.isFile()||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size>8192)throw Error('Unsafe identity file');
  identity=Ed25519KeyIdentity.fromJSON(await f.readFile('utf8'));
 }finally{await f.close();}
 const sdk=await import(pathToFileURL(resolve(root,'sdk/typescript/dist/index.js')).href);
 const {idlFactory}=await import(pathToFileURL(resolve(root,'src/declarations/backend/backend.did.js')).href);
 return {...config,identity,sdk,idlFactory};
}
export async function createCommands({owner}){
 const options=await createSetupOptions();
 if(options.identity.getPrincipal().toText()!==owner)throw Error('Configured identity mismatch');
 const binding=await loadOwnerBinding(join(options.directory,'binding.json'));
 if(binding.storageOwner!==owner)throw Error('Configured binding owner mismatch');
 return (await setupOwnerRuntime({...options,allowCreate:false})).commands;
}
