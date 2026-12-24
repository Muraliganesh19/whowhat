// Who What on Cloudflare.
//
// Requests that match a file in ./site are served as static assets and never reach this code.
// Everything else lands here:
//   GET /api/health               lets the page know it can use the room server
//   GET /api/room/<CODE>/ws       WebSocket into that room's Durable Object
//
// A Room is a relay, like the MQTT relays it replaces: the host publishes game state and players
// send buzzes, bids and answers to the host. Unlike the public relays, a room belongs to the host that
// claimed it (a secret key), so players can't pretend to be the host.
import { DurableObject } from 'cloudflare:workers';

const MAX_MSG = 256 * 1024;                     // the online mirror state is a few KB; anything huge is ignored
const PLAYER_TYPES = new Set(['hi', 'buzz', 'bid', 'ans']);
const FORGET_AFTER = 14 * 24 * 3600 * 1000;    // a room code is released after two quiet weeks

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, rooms: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const m = url.pathname.match(/^\/api\/room\/([A-Z]{4})\/ws$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(req);
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.last = null;        // latest host state, in memory only: lost when the room sleeps, and the host resends it
    this.rate = new Map();   // per-socket message counts
    // Keep-alive pings are answered by the runtime without waking the room, so idle rooms cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  hosts() { return this.ctx.getWebSockets('host'); }
  players() { return this.ctx.getWebSockets('player'); }
  send(list, obj) { const text = typeof obj === 'string' ? obj : JSON.stringify(obj); for (const w of list) { try { w.send(text); } catch (e) {} } }

  async fetch(req) {
    const url = new URL(req.url);
    const role = url.searchParams.get('role') === 'host' ? 'host' : 'player';
    const dev = (url.searchParams.get('dev') || '').replace(/[^\w-]/g, '').slice(0, 40) || crypto.randomUUID().slice(0, 12);
    const [client, server] = Object.values(new WebSocketPair());

    if (role === 'host') {
      const key = url.searchParams.get('key') || '';
      if (!/^[\w-]{16,64}$/.test(key)) return new Response('Bad host key', { status: 400 });
      const saved = await this.ctx.storage.get('key');
      if (saved && saved !== key) {
        // Someone else's room: accept and close at once, so the page gets a clear reason (4003) and picks a new code.
        this.ctx.acceptWebSocket(server, ['taken']);
        server.close(4003, 'Room code taken');
        return new Response(null, { status: 101, webSocket: client });
      }
      if (!saved) await this.ctx.storage.put('key', key);
      await this.ctx.storage.setAlarm(Date.now() + FORGET_AFTER);
    }

    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, dev, team: -1 });
    if (role === 'host') {
      const devs = this.players().map(w => w.deserializeAttachment() || {}).map(a => ({ dev: a.dev, team: a.team }));
      server.send(JSON.stringify({ topic: 'sys', m: { t: 'roster', devs } }));
      this.send(this.players(), { topic: 'sys', m: { t: 'host', on: true } });
    } else {
      server.send(JSON.stringify({ topic: 'sys', m: { t: 'host', on: this.hosts().length > 0 } }));
      if (this.last) server.send(this.last);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  allow(ws) {
    const now = Date.now();
    let r = this.rate.get(ws);
    if (!r || now - r.t > 10000) { r = { t: now, n: 0 }; this.rate.set(ws, r); }
    return ++r.n <= 40;      // 40 messages per 10 seconds per player is far more than any real player sends
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    const a = ws.deserializeAttachment() || {};
    let msg;
    try { msg = JSON.parse(data); } catch (e) { return; }
    if (!msg || typeof msg !== 'object' || !msg.m || typeof msg.m !== 'object') return;

    if (a.role === 'host') {
      if (msg.topic !== 'host') return;
      this.last = data;
      this.send(this.players(), data);
      return;
    }
    if (a.role !== 'player' || msg.topic !== 'in' || !PLAYER_TYPES.has(msg.m.t) || !this.allow(ws)) return;
    const m = msg.m;
    const team = Number.isInteger(m.team) && m.team >= -1 && m.team < 6 ? m.team : -1;
    // Rebuild the message from known fields only. The device id comes from the connection, not the message,
    // and sat is the server's arrival time, for fair buzzing later.
    const out = { t: m.t, id: String(m.id || '').slice(0, 24), dev: a.dev, team, need: m.need ? 1 : 0, sat: Date.now() };
    if (typeof m.k === 'string') out.k = m.k.slice(0, 12);
    if (m.t === 'hi' && typeof m.name === 'string') out.name = m.name.slice(0, 18);   // solo players join by name
    if (Number.isInteger(m.a)) out.a = m.a;      // the price on the player's bid button, or a Math Battle answer
    if (m.t === 'ans' && Number.isInteger(m.ms)) out.ms = m.ms;   // how long the player took, by their own clock; the host limits it
    if (m.t === 'hi' && team !== a.team) { a.team = team; ws.serializeAttachment(a); }
    if (m.t === 'hi' && m.need && this.last) ws.send(this.last);
    this.send(this.hosts(), { topic: 'in', m: out });
  }

  async webSocketClose(ws, code, reason) {
    const a = ws.deserializeAttachment() || {};
    this.rate.delete(ws);
    if (a.role === 'host') {
      if (!this.hosts().some(h => h !== ws)) this.send(this.players(), { topic: 'sys', m: { t: 'host', on: false } });
    } else if (a.role === 'player') {
      this.send(this.hosts(), { topic: 'sys', m: { t: 'bye', dev: a.dev } });
    }
    try { ws.close(code, reason); } catch (e) {}
  }

  async webSocketError(ws) { await this.webSocketClose(ws, 1011, 'error'); }

  async alarm() {
    if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + FORGET_AFTER);
    else await this.ctx.storage.deleteAll();
  }
}
