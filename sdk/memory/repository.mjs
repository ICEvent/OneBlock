import {createHash} from 'node:crypto';
const fingerprint=a=>createHash('sha256').update(JSON.stringify([a.namespace,a.kind,a.subject,a.content])).digest('hex');
export class MemoryRepository {
 #owner; #atoms=new Map(); #forgotten=new Set();
 constructor(ownerId){if(typeof ownerId!=='string'||!ownerId.trim())throw new Error('Missing owner');this.#owner=ownerId;}
 stage(atom){
  if(!atom||atom.ownerId!==this.#owner||atom.status!=='proposed'||atom.revision!==1||atom.schemaVersion!=='0.1'||typeof atom.id!=='string'||!atom.id||typeof atom.content!=='string'||!atom.content.trim()||typeof atom.namespace!=='string'||typeof atom.kind!=='string'||typeof atom.subject!=='string'||!Array.isArray(atom.provenance)||!atom.provenance.length)throw new Error('Invalid proposal');
  const key=fingerprint(atom);
  if(this.#forgotten.has(key)||this.#atoms.has(atom.id)||[...this.#atoms.values()].some(a=>fingerprint(a)===key))return false;
  this.#atoms.set(atom.id,structuredClone(atom));return true;
 }
 list(){return structuredClone([...this.#atoms.values()]);}
 review(id,expectedRevision,accept){
  const atom=this.#atoms.get(id);
  if(!atom||atom.revision!==expectedRevision||atom.status!=='proposed'||typeof accept!=='boolean')throw new Error('Invalid review or stale revision');
  if(!accept){this.#atoms.delete(id);return null;}
  atom.status='active';atom.revision++;return structuredClone(atom);
 }
 forget(id,expectedRevision){
  const atom=this.#atoms.get(id);
  if(!atom||atom.revision!==expectedRevision)throw new Error('Invalid or stale revision');
  this.#forgotten.add(fingerprint(atom));this.#atoms.delete(id);
 }
 snapshot(){return {version:'0.1',ownerId:this.#owner,atoms:this.list(),forgotten:[...this.#forgotten]};}
 static restore(snapshot,ownerId){
  if(!snapshot||snapshot.version!=='0.1'||snapshot.ownerId!==ownerId||!Array.isArray(snapshot.atoms)||!Array.isArray(snapshot.forgotten))throw new Error('Invalid snapshot');
  const repo=new MemoryRepository(ownerId);
  for(const key of snapshot.forgotten){if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw new Error('Invalid suppression marker');repo.#forgotten.add(key);}
  for(const atom of snapshot.atoms){
   if(!['active','proposed'].includes(atom.status)||!Number.isSafeInteger(atom.revision)||atom.revision!==(atom.status==='active'?2:1))throw new Error('Invalid snapshot atom');
   if(!repo.stage({...atom,status:'proposed',revision:1}))throw new Error('Duplicate or suppressed atom');
   if(atom.status==='active')repo.review(atom.id,1,true);
  }
  return repo;
 }
}
