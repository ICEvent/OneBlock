// Browser-compatible counterpart of vault.mjs; same AES-GCM wire envelope.
const aad = new TextEncoder().encode('oneblock-memory-vault:0.1');
const encode = bytes => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function importKey(key) {
  if (!(key instanceof Uint8Array) || key.length !== 32) throw Error('Expected 32-byte key');
  return crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sealBrowserVault(snapshot, key) {
  const secret = await importKey(key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:aad, tagLength:128}, secret, bytes));
  return {version:'0.1', algorithm:'aes-256-gcm', iv:encode(iv), tag:encode(sealed.slice(-16)), ciphertext:encode(sealed.slice(0,-16))};
}
export async function openBrowserVault(envelope, key) {
  if (envelope?.version !== '0.1' || envelope.algorithm !== 'aes-256-gcm') throw Error('Unsupported vault');
  const iv = decode(envelope.iv), tag = decode(envelope.tag), ciphertext = decode(envelope.ciphertext);
  if (iv.length !== 12 || tag.length !== 16) throw Error('Invalid envelope');
  const sealed = new Uint8Array(ciphertext.length + tag.length);
  sealed.set(ciphertext); sealed.set(tag, ciphertext.length);
  const secret = await importKey(key);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv, additionalData:aad, tagLength:128}, secret, sealed);
  return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(plain));
}
