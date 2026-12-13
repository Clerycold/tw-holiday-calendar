import {DurableObject} from 'cloudflare:workers';
import {RoomEngine,roomName,allowedOrigin,CAPACITY} from './room.mjs';

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/'){url.pathname='/chill/';return Response.redirect(url.href,302);}
    if(url.pathname==='/_island/health')return Response.json({ok:true,service:'holiday-island'});
    if(url.pathname!=='/_island/ws')return env.ASSETS.fetch(request);
    const room=roomName(url.searchParams.get('room')||'breeze');
    if(!room)return new Response('Invalid room',{status:400});
    if(!allowedOrigin(request.headers.get('Origin'),url.origin,env.ALLOWED_ORIGINS,env.DEVELOPMENT==='true'))return new Response('Origin not allowed',{status:403});
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426});
    return env.ISLAND_ROOMS.getByName(room).fetch(request);
  }
};

export class IslandRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);this.engine=null;this.sockets=new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('island-ping','island-pong'));
    for(const socket of ctx.getWebSockets()){
      const attachment=socket.deserializeAttachment();if(!attachment?.id)continue;
      if(!this.engine)this.engine=new RoomEngine(attachment.room);
      this.sockets.set(attachment.id,socket);this.engine.connect(this.wire(socket),attachment);
    }
  }
  wire(socket){return{send:data=>socket.send(data),close:(code,reason)=>{try{socket.close(code,reason);}catch{}},save:data=>socket.serializeAttachment({...data,room:this.engine.room})};}
  async fetch(request){
    const room=roomName(new URL(request.url).searchParams.get('room')||'breeze');
    if(!this.engine)this.engine=new RoomEngine(room);
    if(this.ctx.getWebSockets().length>=CAPACITY){
      const[client,rejected]=Object.values(new WebSocketPair());rejected.accept();rejected.close(4001,'ROOM_FULL');
      return new Response(null,{status:101,webSocket:client});
    }
    const[client,server]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(server);
    const id=this.engine.connect(this.wire(server));this.sockets.set(id,server);
    if(!await this.ctx.storage.getAlarm())await this.ctx.storage.setAlarm(Date.now()+15000);
    return new Response(null,{status:101,webSocket:client});
  }
  webSocketMessage(socket,message){const attachment=socket.deserializeAttachment();if(attachment)this.engine.receive(attachment.id,message);}
  webSocketClose(socket,code=1000,reason=''){const id=socket.deserializeAttachment()?.id;if(id){this.engine?.disconnect(id);this.sockets.delete(id);}try{socket.close([1005,1006,1015].includes(code)?1000:code,reason);}catch{}}
  webSocketError(socket){this.webSocketClose(socket);try{socket.close(1011,'CONNECTION_ERROR');}catch{}}
  async alarm(){
    if(!this.engine)return;
    this.engine.reap(session=>this.ctx.getWebSocketAutoResponseTimestamp(this.sockets.get(session.id))?.getTime()||0);
    if(this.engine.sessions.size)await this.ctx.storage.setAlarm(Date.now()+(Array.from(this.engine.sessions.values()).some(s=>!s.joined)?15000:60000));
  }
}
