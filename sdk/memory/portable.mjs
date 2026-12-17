import {stageMemoryImport} from './import.mjs';
// Explicit owner-local plaintext sharing export; not a complete recovery backup.
export function exportPortable(repo,{namespaces,collections}={}){
 if(!Array.isArray(namespaces)||!namespaces.length||!namespaces.every(n=>typeof n==='string'&&n.trim()))throw new Error('Explicit namespace scope required');
 const records=repo.list().filter(a=>a.status==='active'&&a.kind!=='instruction'&&namespaces.includes(a.namespace));
 const ids=new Set(records.map(a=>a.id));
 return {format:'oneblock-memory-portable',version:'0.1',records,collections:collections?collections.list().map(c=>({...c,atomIds:c.atomIds.filter(id=>ids.has(id))})).filter(c=>c.atomIds.length):[]};
}
// Foreign claims and IDs are not trusted. Reimport as new proposals.
export function stagePortable(input,{ownerId,sourceId,namespace}={}){
 if(typeof input!=='string'||input.length>2000000)throw new Error('Invalid portable size');
 const data=JSON.parse(input);
 if(!data||data.format!=='oneblock-memory-portable'||data.version!=='0.1'||!Array.isArray(data.records))throw new Error('Invalid portable package');
 return stageMemoryImport(JSON.stringify(data.records.map(a=>{if(!a||typeof a.content!=='string')throw new Error('Invalid portable record');return {kind:a.kind,subject:a.subject,content:a.content};})),{ownerId,sourceId,namespace,format:'json'});
}
