import {open,readFile,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
function scope(s){if(!s||!['owner','storageId','canisterId','network'].every(k=>typeof s[k]==='string'&&s[k].length))throw Error('Explicit upload scope required');return ['owner','storageId','canisterId','network'].map(k=>s[k]);}
function validate(p){if(typeof p.requestId!=='string'||!p.requestId.length||p.requestId.length>128||!Buffer.isBuffer(p.bytes)||p.bytes.length<1||p.bytes.length>10485760)throw Error('Invalid prepared upload');}
export async function saveUploadIntent(path,endpoint,prepared){
 validate(prepared);
 const record={version:1,scope:scope(endpoint),requestId:prepared.requestId,bytes:prepared.bytes.toString('base64'),sha256:hash(prepared.bytes)};
 const f=await open(path,'wx',0o600);
 try{await f.writeFile(JSON.stringify(record));await f.sync();}finally{await f.close();}
}
export async function loadUploadIntent(path,endpoint){
 const r=JSON.parse(await readFile(path,'utf8'));
 if(r.version!==1||JSON.stringify(r.scope)!==JSON.stringify(scope(endpoint)))throw Error('Upload scope mismatch');
 const p={requestId:r.requestId,bytes:Buffer.from(r.bytes,'base64')};
 validate(p);
 if(hash(p.bytes)!==r.sha256)throw Error('Upload journal digest mismatch');
 return p;
}
// Caller must verify completion and persist the resulting object reference first.
export async function clearUploadIntent(path){await unlink(path);}
