const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
export function createGatewayHttp({gateway}={}){
 return async function handle(req){
  const path=new URL(req.url).pathname;
  if(req.method==='GET'&&path==='/api/health')return reply(200,{status:'ok',configured:typeof gateway==='function'});
  if(req.method==='GET'&&path==='/api/memory/discover')return reply(200,{protocol:'0.1',context:typeof gateway==='function',authentication:'ed25519-v1'});
  if(path!=='/api/memory/context')return reply(404,{error:'not found'});
  if(req.method!=='POST')return reply(405,{error:'method not allowed'});
  if(typeof gateway!=='function')return reply(503,{error:'unavailable'});
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415,{error:'unsupported content type'});
  let body;
  try{
   const reader=req.body?.getReader();if(!reader)return reply(400,{error:'invalid request'});
   const chunks=[];let size=0;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();return reply(413,{error:'request too large'});}chunks.push(Buffer.from(value));}
   body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
   if(!body||typeof body.request!=='object'||!body.request||typeof body.credential!=='object'||!body.credential)return reply(400,{error:'invalid request'});
  }catch{return reply(400,{error:'invalid request'});}
  try{return reply(200,await gateway(body.request,body.credential));}
  catch{return reply(403,{error:'request denied'});}
 };
}
