import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
const aad=Buffer.from('oneblock-memory-vault:0.1');
function checkKey(key){if(!Buffer.isBuffer(key)||key.length!==32)throw new Error('Expected 32-byte key');}
export function sealVault(snapshot,key){
 checkKey(key);
 const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(aad);
 const ciphertext=Buffer.concat([cipher.update(JSON.stringify(snapshot),'utf8'),cipher.final()]);
 return {version:'0.1',algorithm:'aes-256-gcm',iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')};
}
export function openVault(envelope,key){
 checkKey(key);
 if(envelope.version!=='0.1'||envelope.algorithm!=='aes-256-gcm')throw new Error('Unsupported vault');
 const iv=Buffer.from(envelope.iv,'base64'),tag=Buffer.from(envelope.tag,'base64');
 if(iv.length!==12||tag.length!==16)throw new Error('Invalid envelope');
 const decipher=createDecipheriv('aes-256-gcm',key,iv,{authTagLength:16});
 decipher.setAAD(aad);decipher.setAuthTag(tag);
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64')),decipher.final()]).toString('utf8'));
}
