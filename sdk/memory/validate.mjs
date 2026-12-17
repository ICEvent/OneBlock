const kinds=new Set(['fact','experience','preference','knowledge','goal','decision','requirement','state','relationship','reflection','instruction','pattern']);
const assertions=new Set(['self_reported','observed','inferred','attested','unknown']);
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validateProposal(a,owner){
 if(!exact(a,['schemaVersion','id','ownerId','namespace','kind','subject','content','provenance','revision','status'])||a.schemaVersion!=='0.1'||a.ownerId!==owner||!nonempty(owner)||![a.id,a.namespace,a.subject,a.content].every(nonempty)||!kinds.has(a.kind)||a.revision!==1||a.status!=='proposed'||!Array.isArray(a.provenance)||!a.provenance.length||!a.provenance.every(p=>exact(p,['sourceId','resourceId','assertionType'])&&nonempty(p.sourceId)&&nonempty(p.resourceId)&&assertions.has(p.assertionType)))throw new Error('Invalid proposal');
 return a;
}
