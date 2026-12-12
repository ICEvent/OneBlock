import {validateProposal} from './validate.mjs';
const identity=a=>JSON.stringify([a.namespace,a.kind,a.subject]);
const sourceKey=p=>JSON.stringify([p.sourceId,p.resourceId,p.assertionType]);
const mutable=new Set(['state','preference','requirement','goal','decision']);
export function reconcileMemory(repo,proposal){
 const owner=repo.snapshot().ownerId;
 validateProposal(proposal,owner);
 const atoms=repo.list();
 // Probe a restored copy to respect private suppression markers without mutation.
 const probe=repo.constructor.restore(repo.snapshot(),owner);
 const exact=atoms.filter(a=>identity(a)===identity(proposal)&&a.content===proposal.content);
 if(exact.length){
  const a=exact[0],known=new Set(a.provenance.map(sourceKey));
  const additional=proposal.provenance.some(p=>!known.has(sourceKey(p)));
  return {action:additional&&a.status==='active'?'merge_provenance':additional?'review_pending':'duplicate',targetId:a.id,expectedRevision:a.revision};
 }
 if(!probe.stage(proposal))return {action:'blocked'};
 // Generic imported subjects are not reliable entity identifiers.
 const candidates=proposal.subject==='Imported memory'?[]:atoms.filter(a=>identity(a)===identity(proposal));
 if(candidates.length===0||proposal.kind==='experience')return {action:'stage_new'};
 if(candidates.length===1&&candidates[0].status==='active'&&mutable.has(proposal.kind)){
  const a=candidates[0];return {action:'review_update',targetId:a.id,expectedRevision:a.revision};
 }
 return {action:'review_conflict',candidateIds:candidates.map(a=>a.id)};
}
// Explicit owner-local acceptance only; recompute to detect stale plans.
export function acceptReconciliation(repo,proposal,plan){
 const fresh=reconcileMemory(repo,proposal);
 if(JSON.stringify(fresh)!==JSON.stringify(plan))throw new Error('Stale reconciliation plan');
 if(fresh.action==='stage_new')return repo.stage(proposal);
 if(['merge_provenance','review_update'].includes(fresh.action))return repo.revise(fresh.targetId,fresh.expectedRevision,proposal);
 throw new Error('Action requires separate resolution or is blocked');
}
