// actor must already be connected to the trusted endpoint using the owner identity.
export async function discoverOwnerStorage({actor,owner,storageId}){
 if(typeof owner!=='string'||!owner||owner==='2vxsx-fae'||typeof storageId!=='string'||!storageId.trim())throw Error('Explicit owner and storage ID required');
 const types=await actor.getStorageType('ice.memory');
 const type=types?.[0];
 if(types?.length!==1||type.id!=='ice.memory'||type.version!==1n||type.dataPlaneReady!==true)throw Error('Memory v1 data plane unavailable');
 const instances=await actor.getStorageInstance(storageId);
 const instance=instances?.[0];
 if(instances?.length!==1||instance.storageType!=='ice.memory'||instance.typeVersion!==1n||instance.key?.storageId!==storageId||instance.key?.owner?.principal?.toText()!==owner)throw Error('Owner Memory instance mismatch');
 return instance.key;
}
