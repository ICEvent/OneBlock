import {randomUUID} from 'node:crypto';
export class MemoryCollections {
 #repo; #items=new Map();
 constructor(repo){this.#repo=repo;}
 create(name){if(typeof name!=='string'||!name.trim())throw new Error('Invalid collection name');const id=randomUUID();this.#items.set(id,{id,name:name.trim(),atomIds:[]});return id;}
 add(id,atomId){const c=this.#items.get(id);if(!c||!this.#repo.list().some(a=>a.id===atomId&&a.status==='active'))throw new Error('Invalid collection or atom');if(!c.atomIds.includes(atomId))c.atomIds.push(atomId);}
 remove(id,atomId){const c=this.#items.get(id);if(!c)throw new Error('Unknown collection');c.atomIds=c.atomIds.filter(a=>a!==atomId);}
 list(){const active=new Set(this.#repo.list().filter(a=>a.status==='active').map(a=>a.id));return structuredClone([...this.#items.values()].map(c=>({...c,atomIds:c.atomIds.filter(id=>active.has(id))})));}
 snapshot(){return this.list();}
 static restore(repo,items){
  if(!Array.isArray(items))throw new Error('Invalid collections');
  const result=new MemoryCollections(repo),active=new Set(repo.list().filter(a=>a.status==='active').map(a=>a.id));
  for(const c of items){
   if(!c||typeof c.id!=='string'||!c.id.trim()||typeof c.name!=='string'||!c.name.trim()||result.#items.has(c.id)||!Array.isArray(c.atomIds)||new Set(c.atomIds).size!==c.atomIds.length||!c.atomIds.every(id=>active.has(id)))throw new Error('Invalid collection snapshot');
   result.#items.set(c.id,{id:c.id,name:c.name,atomIds:[...c.atomIds]});
  }
  return result;
 }
 records(id){const c=this.list().find(c=>c.id===id);if(!c)throw new Error('Unknown collection');return this.#repo.list().filter(a=>c.atomIds.includes(a.id));}
}
