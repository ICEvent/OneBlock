import {createIcpMemoryGateway} from './gateway-icp.mjs';
import {createGatewayHttp} from './gateway-http.mjs';
// Deployment supplies trusted registry actor and explicitly authorized repository
// provider. No request-supplied endpoint, key, storage binding or owner identity.
export function createGatewayRuntime(ports){
 if(ports===undefined)return createGatewayHttp();
 const {actor,principal,audience,loadRepository,audit}=ports;
 if(!actor||!['getAgentKey','consumeGatewayNonce','checkGatewayDelivery'].every(k=>typeof actor[k]==='function')||
    typeof principal!=='function'||typeof audience!=='string'||!audience.trim()||
    typeof loadRepository!=='function'||typeof audit!=='function')throw Error('Incomplete trusted gateway runtime');
 return createGatewayHttp({gateway:createIcpMemoryGateway({actor,principal,audience,loadRepository,audit})});
}
