// Recovery keys are generated locally. No persistence or network access.
const PREFIX='oneblock-memory-key-v1:';
export function generateRecoveryKey(){
 return crypto.getRandomValues(new Uint8Array(32));
}
export function exportRecoveryKey(key){
 if(!(key instanceof Uint8Array)||key.length!==32)throw Error('Invalid recovery key');
 return PREFIX+Array.from(key,b=>b.toString(16).padStart(2,'0')).join('');
}
export function importRecoveryKey(text){
 if(typeof text!=='string'||!/^oneblock-memory-key-v1:[0-9a-f]{64}$/.test(text.trim()))throw Error('Invalid recovery key format');
 const hex=text.trim().slice(PREFIX.length);
 return Uint8Array.from({length:32},(_,i)=>parseInt(hex.slice(i*2,i*2+2),16));
}
