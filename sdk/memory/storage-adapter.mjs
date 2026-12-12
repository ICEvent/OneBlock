import {sealVault,openVault} from './vault.mjs';
import {MemoryRepository} from './repository.mjs';
// Adapter receives encrypted JSON only; caller binds it to one trusted storage location.
export class EncryptedRepositoryStore {
 #adapter;
 constructor(adapter){if(!adapter||typeof adapter.read!=='function'||typeof adapter.write!=='function')throw new Error('Invalid storage adapter');this.#adapter=adapter;}
 async save(repo,key){await this.#adapter.write(JSON.stringify(sealVault(repo.snapshot(),key)));}
 async load(owner,key){return MemoryRepository.restore(openVault(JSON.parse(await this.#adapter.read()),key),owner);}
}
