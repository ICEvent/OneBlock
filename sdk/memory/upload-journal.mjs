import {open,unlink,link} from 'node:fs/promises';
import {dirname} from 'node:path';
import {constants} from 'node:fs';
async function syncDirectory(path){const d=await open(dirname(path),'r');try{await d.sync();}finally{await d.close();}}
import {createHash,randomUUID} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
function scope(s){if(!s||!['owner','storageId','canisterId','network'].every(k=>typeof s[k]==='string'&&s[k].length))throw Error('Explicit upload scope required');return ['owner','storageId','canisterId','network'].map(k=>s[k]);}
function validate(p){if(typeof p.requestId!=='string'||!p.requestId.length||p.requestId.length>128||!Buffer.isBuffer(p.bytes)||p.bytes.length<1||p.bytes.length>10485760)throw Error('Invalid prepared upload');}
export async function saveUploadIntent(path,endpoint,prepared){
 validate(prepared);
 const record={version:1,scope:scope(endpoint),requestId:prepared.requestId,bytes:prepared.bytes.toString('base64'),sha256:hash(prepared.bytes)};
 const temp=path+'.tmp-'+randomUUID();
 const f=await open(temp,'wx',0o600);
 try{
  try{await f.writeFile(JSON.stringify(record));await f.sync();}finally{await f.close();}
  await link(temp,path);
  await syncDirectory(path);
 }finally{await unlink(temp);await syncDirectory(path);}
}
export async function loadUploadIntent(path,endpoint){
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let r;
 try{
  const s=await f.stat();
  if(!s.isFile()||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size<1||s.size>14_100_000)throw Error('Unsafe upload journal');
  r=JSON.parse(await f.readFile('utf8'));
 }finally{await f.close();}
 if(r.version!==1||JSON.stringify(r.scope)!==JSON.stringify(scope(endpoint)))throw Error('Upload scope mismatch');
 const p={requestId:r.requestId,bytes:Buffer.from(r.bytes,'base64')};
 validate(p);
 if(hash(p.bytes)!==r.sha256)throw Error('Upload journal digest mismatch');
 return p;
}
// Caller must verify completion and persist the resulting object reference first.
export async function clearUploadIntent(path){await unlink(path);await syncDirectory(path);}
