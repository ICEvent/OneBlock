import {isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setupOwnerRuntime} from '../sdk/memory/owner-setup-runtime.mjs';
export async function runStorageSetup(runtimePath){
 if(!runtimePath||!isAbsolute(runtimePath))throw Error('Set ONEBLOCK_STORAGE_RUNTIME to a trusted absolute local module path');
 const runtime=await import(pathToFileURL(runtimePath).href);
 if(typeof runtime.createSetupOptions!=='function')throw Error('Runtime must export createSetupOptions');
 const {commands,paths}=await setupOwnerRuntime(await runtime.createSetupOptions());
 return {status:commands.status(),memoryPath:paths.memoryPath,keyPath:paths.keyPath};
}
