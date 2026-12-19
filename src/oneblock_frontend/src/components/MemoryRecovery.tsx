import React, {useEffect, useRef, useState} from 'react';
// @ts-ignore Shared browser-only SDK module, covered by Open Memory tests.
import {generateRecoveryKey,exportRecoveryKey,importRecoveryKey} from '../../../../sdk/memory/browser-recovery.mjs';

export default function MemoryRecovery() {
 const key = useRef<Uint8Array|null>(null);
 const [unlocked,setUnlocked]=useState(false);
 const [input,setInput]=useState('');
 const [error,setError]=useState('');
 const [backedUp,setBackedUp]=useState(false);
 useEffect(()=>()=>{key.current?.fill(0);key.current=null;},[]);
 function lock(){key.current?.fill(0);key.current=null;setUnlocked(false);setBackedUp(false);setInput('');setError('');}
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
   <button onClick={exportKey}>Download recovery key</button>
   <label><input type="checkbox" checked={backedUp} onChange={e=>setBackedUp(e.target.checked)}/> I have securely backed up this key.</label>
   <button onClick={lock}>Lock / clear key</button>
  </>}
  <p>Memory upload is not enabled yet.</p>
 </section>;
}
