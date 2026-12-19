import {Actor} from '@dfinity/agent';
import {Principal} from '@dfinity/principal';
// @ts-ignore Shared browser SDK
import {BrowserMemoryObjects} from '../../../../sdk/memory/browser-storage.mjs';
import React, {useEffect, useRef, useState} from 'react';
// @ts-ignore Shared browser-only SDK module, covered by Open Memory tests.
import {generateRecoveryKey,exportRecoveryKey,importRecoveryKey} from '../../../../sdk/memory/browser-recovery.mjs';

const storageIDL=({IDL}:any)=>{
 const Status=IDL.Variant({aborted:IDL.Null,uploading:IDL.Null,complete:IDL.Null});
 const Hash=IDL.Opt(IDL.Vec(IDL.Nat8));
 const ErrorType=IDL.Variant({conflict:IDL.Record({currentRevision:IDL.Nat64}),internal:IDL.Text,invalid:IDL.Text,forbidden:IDL.Null,alreadyExists:IDL.Null,notFound:IDL.Null});
 const result=(ok:any)=>IDL.Variant({ok,err:ErrorType});
 const Key=IDL.Record({owner:IDL.Variant({principal:IDL.Principal,group:IDL.Record({id:IDL.Text,namespace:IDL.Text})}),storageId:IDL.Text});
 const Info=IDL.Record({status:Status,sha256:Hash,size:IDL.Nat,objectId:IDL.Text,chunkCount:IDL.Nat});
 const Session=IDL.Record({status:Status,size:IDL.Nat,objectId:IDL.Text,chunkCount:IDL.Nat,sessionId:IDL.Text});
 return IDL.Service({
 beginStorageObjectUpload:IDL.Func([IDL.Text,IDL.Record({sha256:Hash,size:IDL.Nat,mimeType:IDL.Text,fileName:IDL.Opt(IDL.Text),clientRequestId:IDL.Opt(IDL.Text)})],[result(Session)],[]),
 uploadObjectChunk:IDL.Func([IDL.Text,IDL.Nat,IDL.Vec(IDL.Nat8)],[result(IDL.Null)],[]),
 finalizeObjectUpload:IDL.Func([IDL.Text],[result(Session)],[]),
 getObjectStorageKey:IDL.Func([IDL.Text],[IDL.Opt(Key)],['query']),
 getObjectInfo:IDL.Func([IDL.Text],[result(Info)],['query']),
 readStorageObjectChunk:IDL.Func([Key,IDL.Text,IDL.Nat,IDL.Text],[result(IDL.Record({data:IDL.Vec(IDL.Nat8),chunkNum:IDL.Nat,objectId:IDL.Text,chunkCount:IDL.Nat,objectSize:IDL.Nat}))],[])
 });
};
export default function MemoryRecovery({agent,owner,personal}:{agent:any;owner:string;personal:any}) {
 const key = useRef<Uint8Array|null>(null);
 const [unlocked,setUnlocked]=useState(false);
 const [input,setInput]=useState('');
 const [error,setError]=useState('');
 const [backedUp,setBackedUp]=useState(false);
 const [busy,setBusy]=useState(false);
 const [file,setFile]=useState<File|null>(null);
 const [reference,setReference]=useState('');
 const pending=useRef<any>(null);
 const [hasPending,setHasPending]=useState(false);
 const save=(name:string,value:any)=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 async function transfer(action:'upload'|'download'){
  if(busy||!key.current||!backedUp||!personal?.enabled)return;
  setBusy(true);setError('');
  try{
   if((await agent.getPrincipal()).toText()!==owner||personal.owner.toText()!==owner)throw Error('Owner mismatch');
   const provider=personal.storageCanister.toText();
   const client=new BrowserMemoryObjects(Actor.createActor<any>(storageIDL,{agent,canisterId:provider}),{owner:{principal:Principal.fromText(owner)},storageId:personal.storageId},provider);
   if(action==='upload'){
    if(!pending.current){
     if(!file||file.size>6*1024*1024)throw Error('Choose a JSON or text file up to 6 MiB.');
     const text=await file.text();
     pending.current=await client.prepare({format:'oneblock-import-file-v1',text},key.current);
     setHasPending(true);
    }
    const ref=await client.uploadPrepared(pending.current);
    setReference(JSON.stringify(ref));save('oneblock-memory-reference.json',ref);
    pending.current=null;setHasPending(false);setFile(null);
   }else{
    const snapshot=await client.download(JSON.parse(reference),key.current);
    save('oneblock-memory-restored.json',snapshot);
   }
  }catch(e:any){setError(String(e.message||e));}
  finally{setBusy(false);}
 }
 useEffect(()=>()=>{key.current?.fill(0);key.current=null;},[]);
 function lock(){pending.current=null;setHasPending(false);key.current?.fill(0);key.current=null;setUnlocked(false);setBackedUp(false);setInput('');setError('');}
 function generate(){
  if(!window.confirm('Generate a new recovery key? It cannot decrypt data encrypted with a previous key.'))return;
  lock();key.current=generateRecoveryKey();setUnlocked(true);
 }
 function restore(){
  try{const restored=importRecoveryKey(input);lock();key.current=restored;setUnlocked(true);setBackedUp(true);}
  catch{setError('Invalid recovery key.');}
 }
 function exportKey(){
  if(!key.current)return;
  const blob=new Blob([exportRecoveryKey(key.current)+'\n'],{type:'text/plain'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='oneblock-memory-recovery-key.txt';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="ecosystem-panel profile-model-card">
  <h3>Encryption &amp; Recovery</h3>
  <p>Recovery keys stay in this page session. Store your recovery file securely offline. OneBlock cannot recover a lost key.</p>
  <p role="status">{unlocked?'Key loaded for this session':'No key loaded'}</p>
  {error&&<p role="alert">{error}</p>}
  {!unlocked&&<>
   <button onClick={generate}>Generate recovery key</button>
   <label>Import recovery key <input type="password" autoComplete="off" spellCheck={false} value={input} onChange={e=>setInput(e.target.value)} /></label>
   <button disabled={!input.trim()} onClick={restore}>Restore key</button>
  </>}
  {unlocked&&<>
   <button disabled={busy} onClick={exportKey}>Download recovery key</button>
   <label><input type="checkbox" checked={backedUp} disabled={busy} onChange={e=>setBackedUp(e.target.checked)}/> I have securely backed up this key.</label>
   <button disabled={busy} onClick={lock}>Lock / clear key</button>
  </>}
  <h3>Encrypted file import / restore (experimental)</h3>
  <p>Uses the saved personal storage locator. Keep the downloaded object reference and recovery key. Restored files contain plaintext.</p>
  {personal?.enabled?<p>Destination: {personal.storageCanister.toText()} · {personal.storageId}</p>:<p>Save a personal storage locator first.</p>}
  <input type="file" accept=".json,.txt" disabled={busy||hasPending} onChange={e=>setFile(e.target.files?.[0]??null)}/>
  <button disabled={busy||!unlocked||!backedUp||!personal?.enabled||(!file&&!hasPending)} onClick={()=>void transfer('upload')}>{hasPending?'Retry encrypted upload':'Encrypt and upload'}</button>
  <label>Object reference <textarea disabled={busy} value={reference} onChange={e=>setReference(e.target.value)}/></label>
  <button disabled={busy||!unlocked||!backedUp||!personal?.enabled||!reference.trim()} onClick={()=>void transfer('download')}>Decrypt and download</button>
  {busy&&<p role="status">Processing encrypted object…</p>}
 </section>;
}
