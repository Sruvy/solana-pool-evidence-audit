import {readFile} from 'node:fs/promises';
import http from 'node:http';
import {createReleaseHandler} from './src/release-handler.mjs';
const dir=new URL('./dist/',import.meta.url);
const serve=createReleaseHandler({readFixture:name=>readFile(new URL(name,dir))});
http.createServer(async(req,res)=>{
 const out=await serve(req.method,req.url);
 res.writeHead(out.status,out.headers);res.end(out.body);
}).listen(4318,'127.0.0.1',()=>console.log('Synthetic review only on http://127.0.0.1:4318/fixture/'));
