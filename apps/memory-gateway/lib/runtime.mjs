import {createGatewayRuntime} from '../../../sdk/memory/gateway-runtime.mjs';
// Preview remains fail-closed until trusted deployment ports are supplied.
export const handle=createGatewayRuntime();
