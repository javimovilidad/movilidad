import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import worker from './worker.js';
const root=resolve('dist/client');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
http.createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://localhost:8787');
   if(url.pathname.startsWith('/api/')){
     const init={method:req.method,headers:req.headers};
     if(!['GET','HEAD'].includes(req.method)){init.body=req;init.duplex='half';}
     const response=await worker.fetch(new Request(url,init),process.env);
     res.writeHead(response.status,Object.fromEntries(response.headers));
     res.end(Buffer.from(await response.arrayBuffer()));
     return;
   }
   const path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
   if(!path.startsWith(root+sep)){res.writeHead(404).end();return;}
   const file=await fs.readFile(path);
   res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream'}).end(file);
 }catch{res.writeHead(404).end();}
}).listen(Number(process.env.PORT)||8787);
