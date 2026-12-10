import test from 'node:test';
import assert from 'node:assert/strict';
import {stageMemoryImport} from '../sdk/memory/import.mjs';
const options={ownerId:'synthetic-owner',sourceId:'synthetic-import'};
test('stages text and deduplicates exact records',()=>{
 const result=stageMemoryImport('Example A\nExample A\nExample B',options);
 assert.equal(result.length,2);
 assert.ok(result.every(x=>x.status==='proposed' && x.provenance[0].assertionType==='unknown'));
});
test('does not trust imported owner or status',()=>{
 const [atom]=stageMemoryImport(JSON.stringify([{content:'Example',ownerId:'other',status:'active',kind:'fact'}]),{...options,format:'json'});
 assert.equal(atom.ownerId,options.ownerId);
 assert.equal(atom.status,'proposed');
});
test('rejects malformed input',()=>{
 assert.throws(()=>stageMemoryImport('{}',{...options,format:'json'}));
 assert.throws(()=>stageMemoryImport('text',{}));
 assert.throws(()=>stageMemoryImport('[null]',{...options,format:'json'}));
});
