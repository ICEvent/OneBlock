import {createGatewayHttp} from '../../../sdk/memory/gateway-http.mjs';
// Preview deliberately exposes no memory until trusted runtime ports are configured.
export const handle=createGatewayHttp();
