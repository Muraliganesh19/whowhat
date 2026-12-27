// Who What on Cloudflare.
//
// Requests that match a file in ./site are served as static assets and never reach this code.
// Everything else lands here:
//   GET /api/health               lets the page know it can use the room server
//   GET /api/room/<CODE>/ws       WebSocket into that room's Durable Object
//
// What a room does is in room.mjs, which the same-Wi-Fi server (lan/server.mjs) uses too. Here is only what is special
// about Cloudflare: sleeping between messages, and storage for the host's key.
import { DurableObject } from 'cloudflare:workers';
import { RoomRules, roomOf, PING, PONG } from './room.mjs';

const FORGET_AFTER = 14 * 24 * 3600 * 1000;    // a room code is released after two quiet weeks

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, rooms: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const code = roomOf(url.pathname);
    if (code) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(req);
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rules = new RoomRules({
      all: role => ctx.getWebSockets(role),
      who: ws => ws.deserializeAttachment(),
      remember: (ws, a) => ws.serializeAttachment(a),
      owner: () => ctx.storage.get('key'),
      own: async (key, first) => {
        if (first) await ctx.storage.put('key', key);
        await ctx.storage.setAlarm(Date.now() + FORGET_AFTER);
      }
    });
    // Keep-alive pings are answered by the runtime without waking the room, so idle rooms cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  async fetch(req) {
    const [client, server] = Object.values(new WebSocketPair());
    const wrong = await this.rules.open(req.url, role => { this.ctx.acceptWebSocket(server, [role]); return server; });
    return wrong ? new Response(wrong, { status: 400 }) : new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) { this.rules.message(ws, data); }

  async webSocketClose(ws, code, reason) {
    this.rules.closed(ws);
    try { ws.close(code, reason); } catch (e) {}
  }

  async webSocketError(ws) { await this.webSocketClose(ws, 1011, 'error'); }

  async alarm() {
    if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + FORGET_AFTER);
    else await this.ctx.storage.deleteAll();
  }
}
