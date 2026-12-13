import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer,WebSocket} from 'ws';
import {RoomEngine,roomName,allowedOrigin,MAX_BYTES} from './room.mjs';

const root=path.resolve(fileURLToPath(new URL('../..',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json; charset=utf-8'};
export function createIslandServer(){
  const rooms=new Map(),wss=new WebSocketServer({noServer:true,maxPayload:MAX_BYTES,perMessageDeflate:false});
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/_island/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size}));return;}
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
    let decoded;try{decoded=decodeURIComponent(url.pathname);}catch{res.writeHead(400);res.end();return;}
    if(decoded.split(/[\\/]/).some(p=>p.startsWith('.')||p==='_src')){res.writeHead(404);res.end();return;}
    let filename=path.resolve(root,'.'+decoded);
    if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    try{
      if((await stat(filename)).isDirectory()){
        if(!url.pathname.endsWith('/')){res.writeHead(308,{Location:url.pathname+'/'+url.search});res.end();return;}
        filename=path.join(filename,'index.html');
      }
      const data=await readFile(filename);res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);
    }catch{res.writeHead(404);res.end('Not found');}
  });
  server.on('upgrade',(req,socket,head)=>{
    const url=new URL(req.url,'http://'+req.headers.host),room=roomName(url.searchParams.get('room')||'breeze');
    const reject=status=>{socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);socket.destroy();};
    if(url.pathname!=='/_island/ws'||!room){reject('400 Bad Request');return;}
    if(!allowedOrigin(req.headers.origin,url.origin,'',true)){reject('403 Forbidden');return;}
    if(!rooms.has(room)&&rooms.size>=200){reject('503 Service Unavailable');return;}
    const engine=rooms.get(room)||new RoomEngine(room);rooms.set(room,engine);
    wss.handleUpgrade(req,socket,head,ws=>{
      const id=engine.connect({send:data=>{if(ws.readyState!==WebSocket.OPEN)return;if(ws.bufferedAmount>65536){ws.close(1013,'SLOW_CLIENT');return;}ws.send(data);},close:(code,reason)=>ws.close(code,reason)});
      if(!id)return;
      ws.on('message',(data,binary)=>{if(binary){ws.close(4002,'TEXT_ONLY');return;}engine.receive(id,data.toString());});
      const leave=()=>{engine.disconnect(id);if(!engine.sessions.size)rooms.delete(room);};
      ws.on('close',leave);ws.on('error',leave);
    });
  });
  const timer=setInterval(()=>{for(const [name,room]of rooms){room.reap();if(!room.sessions.size)rooms.delete(name);}},10000);timer.unref();
  return{server,rooms,async close(){clearInterval(timer);for(const ws of wss.clients)ws.terminate();await new Promise(resolve=>server.close(resolve));wss.close();}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const app=createIslandServer(),port=Number(process.env.PORT||8137),host=process.env.HOST||'127.0.0.1';
  app.server.listen(port,host,()=>console.log(`Holiday island: http://${host}:${port}/chill/`));
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await app.close();process.exit(0);});
}
