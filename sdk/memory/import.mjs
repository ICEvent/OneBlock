import { randomUUID } from 'node:crypto';
const kinds = new Set(['fact','experience','preference','knowledge','goal','decision','requirement','state','relationship','reflection','instruction','pattern']);
export function stageMemoryImport(input, {ownerId, sourceId, format='text', namespace='personal'} = {}) {
  if (![ownerId,sourceId,namespace].every(v=>typeof v==='string' && v.trim())) throw new Error('Missing import identity');
  if(typeof input !== 'string' || input.length > 2_000_000) throw new Error('Invalid import size');
  let records;
  if(format==='json') {
    records=JSON.parse(input);
    if(!Array.isArray(records)) throw new Error('Expected array');
  } else if(format==='text' || format==='markdown') {
    records=input.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(content=>({content}));
  } else throw new Error('Unsupported format');
  if(records.length>10000) throw new Error('Too many records');
  const seen=new Set();
  return records.flatMap((record,index)=>{
    if(!record || typeof record.content!=='string' || !record.content.trim()) throw new Error('Invalid record');
    const content=record.content.trim();
    const kind=kinds.has(record.kind)?record.kind:'knowledge';
    const subject=typeof record.subject==='string' && record.subject.trim()?record.subject.trim():'Imported memory';
    const key=JSON.stringify([kind,subject,content]);
    if(seen.has(key)) return [];
    seen.add(key);
    return [{schemaVersion:'0.1',id:randomUUID(),ownerId,namespace,kind,subject,content,provenance:[{sourceId,resourceId:'record-'+index,assertionType:'unknown'}],revision:1,status:'proposed'}];
  });
}
