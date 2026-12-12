const TYPE='ice.memory';
function principal(p){if(!p||typeof p.toText!=='function')throw Error('Invalid principal');return p.toText();}
function instanceOwner(i){return principal(i?.key?.owner?.principal);}
function optional(v){if(!Array.isArray(v)||v.length!==1)throw Error('Storage instance or type unavailable');return v[0];}
export class MemoryStorageDiscovery {
 constructor(actor,{owner,network,canisterId}){
  if(!actor||!owner||!network||!canisterId)throw Error('Explicit storage endpoint and owner required');
  this.actor=actor;this.owner=owner;this.network=network;this.canisterId=canisterId;
 }
 async capabilities(){
  const types=await this.actor.listStorageTypes();
  if(!Array.isArray(types))throw Error('Invalid storage type registry');
  const memory=types.find(t=>t.id===TYPE);
  return {memoryRegistered:!!memory,memoryDataPlaneReady:memory?.dataPlaneReady===true,
   memoryTypeVersion:memory?String(memory.version):null,
   instanceScopedUpload:['beginStorageObjectUpload','listPendingStorageUploads','getObjectStorageKey'].every(m=>typeof this.actor[m]==='function'),
   instanceObjectBinding:typeof this.actor.bindObjectToStorage==='function',
   instanceAcl:['grantStorageAccess','revokeStorageAccess','listStorageObjects','readStorageObjectChunk'].every(m=>typeof this.actor[m]==='function'),
   instanceQuota:['getStorageInstanceUsage','setStorageInstanceQuota'].every(m=>typeof this.actor[m]==='function'),
   instanceAudit:typeof this.actor.listStorageAccessAudit==='function',
   memoryTransportReady:false};
 }
 async list(){
  const instances=await this.actor.listStorageInstances();
  return instances.filter(i=>i.storageType===TYPE&&instanceOwner(i)===this.owner);
 }
 async create(name){
  if(typeof name!=='string'||!name.trim())throw Error('Storage name required');
  const r=await this.actor.createStorageInstance(name.trim(),[TYPE]);
  if(!r||!Object.hasOwn(r,'ok'))throw Error('Storage instance creation failed');
  return this.bind(r.ok.key.storageId);
 }
 async bind(storageId){
  if(typeof storageId!=='string'||!storageId.trim())throw Error('Storage ID required');
  const i=optional(await this.actor.getStorageInstance(storageId));
  const t=optional(await this.actor.getStorageType(TYPE));
  if(i.key.storageId!==storageId||instanceOwner(i)!==this.owner||i.storageType!==TYPE||t.id!==TYPE||typeof i.typeVersion!=='bigint'||i.typeVersion<1n||i.typeVersion!==t.version)throw Error('Storage binding mismatch');
  // Registry readiness alone does not prove instance-scoped transport support.
  return {owner:this.owner,storageId,storageType:TYPE,typeVersion:i.typeVersion.toString(),endpoint:{network:this.network,canisterId:this.canisterId},dataPlaneReady:t.dataPlaneReady===true,status:'pending'};
 }
}
