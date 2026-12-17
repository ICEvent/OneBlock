import {validateProposal} from './validate.mjs';
import {createHash} from 'node:crypto';
const fingerprint=a=>createHash('sha256').update(JSON.stringify([a.namespace,a.kind,a.subject,a.content])).digest('hex');
export class MemoryRepository {
 #owner; #atoms=new Map(); #forgotten=new Set(); #history=new Map();
 constructor(ownerId){if(typeof ownerId!=='string'||!ownerId.trim())throw new Error('Missing owner');this.#owner=ownerId;}
 stage(atom){
  validateProposal(atom,this.#owner);
  const key=fingerprint(atom);
  if(this.#forgotten.has(key)||this.#atoms.has(atom.id)||[...this.#atoms.values()].some(a=>fingerprint(a)===key))return false;
  this.#atoms.set(atom.id,structuredClone(atom));return true;
 }
 history(id){return structuredClone(this.#history.get(id)||[]);}
 revise(id,expectedRevision,proposal){
  const old=this.#atoms.get(id);
  if(!old||old.status!=='active'||old.revision!==expectedRevision)throw new Error('Invalid or stale revision');
  validateProposal(proposal,this.#owner);
  if(proposal.namespace!==old.namespace||proposal.kind!==old.kind||proposal.subject!==old.subject)throw new Error('Revision identity mismatch');
  const key=fingerprint(proposal);
  if(this.#forgotten.has(key)||[...this.#atoms.values()].some(a=>a.id!==id&&fingerprint(a)===key))throw new Error('Duplicate or suppressed revision');
  const provenance=[...new Map([...(old.content===proposal.content?old.provenance:[]),...proposal.provenance].map(p=>[JSON.stringify([p.sourceId,p.resourceId,p.assertionType]),p])).values()];
  const next={...structuredClone(proposal),id,status:'active',revision:old.revision+1,provenance:structuredClone(provenance)};
  this.#history.set(id,[...(this.#history.get(id)||[]),structuredClone(old)]);
  this.#atoms.set(id,next);return structuredClone(next);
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
  for(const a of [atom,...(this.#history.get(id)||[])])this.#forgotten.add(fingerprint(a));this.#history.delete(id);this.#atoms.delete(id);
 }
 snapshot(){return {version:'0.1',ownerId:this.#owner,atoms:this.list(),forgotten:[...this.#forgotten],history:structuredClone([...this.#history])};}
 static restore(snapshot,ownerId){
  if(!snapshot||snapshot.version!=='0.1'||snapshot.ownerId!==ownerId||!Array.isArray(snapshot.atoms)||!Array.isArray(snapshot.forgotten))throw new Error('Invalid snapshot');
  const repo=new MemoryRepository(ownerId);
  for(const key of snapshot.forgotten){if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw new Error('Invalid suppression marker');repo.#forgotten.add(key);}
  for(const atom of snapshot.atoms){
   if(!['active','proposed'].includes(atom.status)||!Number.isSafeInteger(atom.revision)||(atom.status==='active'?atom.revision<2:atom.revision!==1))throw new Error('Invalid snapshot atom');
   if(!repo.stage({...atom,status:'proposed',revision:1}))throw new Error('Duplicate or suppressed atom');
   if(atom.status==='active')repo.#atoms.set(atom.id,structuredClone(atom));
  }
  const history=snapshot.history??[];
  if(!Array.isArray(history))throw new Error('Invalid history');
  for(const entry of history){
   if(!Array.isArray(entry)||entry.length!==2)throw new Error('Invalid history entry');
   const [id,versions]=entry, current=repo.#atoms.get(id);
   if(!current||current.status!=='active'||repo.#history.has(id)||!Array.isArray(versions)||versions.length!==current.revision-2)throw new Error('Invalid history chain');
   versions.forEach((a,i)=>{
    validateProposal({...a,status:'proposed',revision:1},ownerId);
    if(a.id!==id||a.status!=='active'||a.revision!==i+2||a.namespace!==current.namespace||a.kind!==current.kind||a.subject!==current.subject)throw new Error('Invalid historical revision');
   });
   repo.#history.set(id,structuredClone(versions));
  }
  for(const a of repo.#atoms.values())if(a.status==='active'&&(repo.#history.get(a.id)||[]).length!==a.revision-2)throw new Error('Missing history');
  return repo;
 }
}
