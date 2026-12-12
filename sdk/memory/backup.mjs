import {sealVault,openVault} from './vault.mjs';
import {MemoryRepository} from './repository.mjs';
import {MemoryCollections} from './collections.mjs';
// Complete owner-local backup. Adapter and key custody are caller responsibilities.
export function createMemoryBackup(repo,collections,key){
 const repository=repo.snapshot(),items=collections.snapshot();
 MemoryCollections.restore(repo,items);
 return sealVault({format:'oneblock-memory-backup',version:'0.1',repository,collections:items},key);
}
export function restoreMemoryBackup(envelope,ownerId,key){
 const data=openVault(envelope,key);
 if(!data||data.format!=='oneblock-memory-backup'||data.version!=='0.1')throw new Error('Invalid memory backup');
 const repo=MemoryRepository.restore(data.repository,ownerId);
 return {repo,collections:MemoryCollections.restore(repo,data.collections)};
}
