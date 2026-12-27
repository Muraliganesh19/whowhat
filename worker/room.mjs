// The rules of one game room. Two servers run rooms, and both use this file:
//   worker/index.js   the Cloudflare Durable Object, for online play
//   lan/server.mjs    the server on someone's own computer, for play on the same Wi-Fi
// Change how a room behaves here, not there. Those two only say how to reach a socket. dev/tests/room-rules.js plays the
// same exchange against both.
//
// A room is a relay: the host publishes game state, and players send buzzes, bids and answers to the host. It belongs to
// the host that claimed it with a secret key, so players can't pretend to be the host.
//
// `net` is what the server lends us. The rules keep nothing about a socket themselves, because Cloudflare can drop this
// object from memory between two messages while the sockets stay open.
//   net.all(role)        every open socket of that role, 'host' or 'player'
//   net.who(ws)          what was remembered about a socket: { role, dev, team }
//   net.remember(ws, a)  remember it
//   net.owner()          the key of the host this room belongs to, if it has one (may be a promise)
//   net.own(key, first)  the owner is here. first: the room had no owner yet, so store the key (may be a promise)

const MAX_MSG = 256 * 1024;                     // the online mirror state is a few KB; anything huge is ignored
const PLAYER_TYPES = new Set(['hi', 'buzz', 'bid', 'ans']);
const RATE = 40, RATE_MS = 10000;               // 40 messages per 10 seconds per player is far more than any real player sends
export const PING = 'ping', PONG = 'pong';      // the page's keep-alive. Each server answers it itself, without the rules.
export const roomOf = path => (/^\/api\/room\/([A-Z]{4})\/ws$/.exec(path) || [])[1];   // the room code in a WebSocket address

const sys = m => JSON.stringify({ topic: 'sys', m });
const send = (list, text) => { for (const ws of list) { try { ws.send(text); } catch (e) {} } };

export class RoomRules {
  constructor(net) {
    this.net = net;
    this.last = null;        // latest host state, in memory only: Cloudflare forgets it when the room sleeps, and the host sends it again
    this.rate = new Map();   // per-socket message counts
  }
  who(ws) { return this.net.who(ws) || {}; }

  // Someone wants to connect. accept(role) takes the connection and returns its socket.
  // Returns nothing when that went well, and otherwise what is wrong with the request.
  async open(url, accept) {
    const q = new URL(url, 'http://room').searchParams;
    const role = q.get('role') === 'host' ? 'host' : 'player';
    const dev = (q.get('dev') || '').replace(/[^\w-]/g, '').slice(0, 40) || crypto.randomUUID().slice(0, 12);
    if (role === 'host') {
      const key = q.get('key') || '';
      if (!/^[\w-]{16,64}$/.test(key)) return 'Bad host key';
      const owner = await this.net.owner();
      // Someone else's room: accept and close at once, so the page gets a clear reason (4003) and picks a new code.
      if (owner && owner !== key) { accept('taken').close(4003, 'Room code taken'); return; }
      await this.net.own(key, !owner);
    }
    const ws = accept(role);
    this.net.remember(ws, { role, dev, team: -1 });
    if (role === 'host') {
      send([ws], sys({ t: 'roster', devs: this.net.all('player').map(p => this.who(p)).map(a => ({ dev: a.dev, team: a.team })) }));
      send(this.net.all('player'), sys({ t: 'host', on: true }));
    } else {
      send([ws], sys({ t: 'host', on: this.net.all('host').length > 0 }));
      if (this.last) send([ws], this.last);
    }
  }

  allow(ws) {
    const now = Date.now();
    let r = this.rate.get(ws);
    if (!r || now - r.t > RATE_MS) { r = { t: now, n: 0 }; this.rate.set(ws, r); }
    return ++r.n <= RATE;
  }

  message(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    const a = this.who(ws);
    let msg;
    try { msg = JSON.parse(data); } catch (e) { return; }
    if (!msg || typeof msg !== 'object' || !msg.m || typeof msg.m !== 'object') return;

    if (a.role === 'host') {
      if (msg.topic !== 'host') return;
      this.last = data;
      send(this.net.all('player'), data);
      return;
    }
    if (a.role !== 'player' || msg.topic !== 'in' || !PLAYER_TYPES.has(msg.m.t) || !this.allow(ws)) return;
    const m = msg.m;
    const team = Number.isInteger(m.team) && m.team >= -1 && m.team < 6 ? m.team : -1;
    // Rebuild the message from known fields only. The device id comes from the connection, not the message,
    // and sat is the server's arrival time, for fair buzzing later.
    const out = { t: m.t, id: typeof m.id === 'string' ? m.id.slice(0, 24) : '', dev: a.dev, team, need: m.need ? 1 : 0, sat: Date.now() };
    if (typeof m.k === 'string') out.k = m.k.slice(0, 12);
    if (m.t === 'hi' && typeof m.name === 'string') out.name = m.name.slice(0, 18);   // solo players join by name
    if (Number.isInteger(m.a)) out.a = m.a;      // the price on the player's bid button, or the answer
    if (m.t === 'ans' && Number.isInteger(m.ms)) out.ms = m.ms;   // how long the player took, by their own clock; the host limits it
    if (m.t === 'hi' && team !== a.team) this.net.remember(ws, { ...a, team });
    if (m.t === 'hi' && m.need && this.last) send([ws], this.last);
    send(this.net.all('host'), JSON.stringify({ topic: 'in', m: out }));
  }

  // A socket has closed. Some servers still list it for a moment, so it is left out here.
  closed(ws) {
    const a = this.who(ws), rest = role => this.net.all(role).filter(x => x !== ws);
    this.rate.delete(ws);
    if (a.role === 'host' && !rest('host').length) send(rest('player'), sys({ t: 'host', on: false }));
    // A phone that lost its Wi-Fi may be back on a new connection before the old one is noticed as dead. Then it hasn't left.
    if (a.role === 'player' && !rest('player').some(p => this.who(p).dev === a.dev)) send(rest('host'), sys({ t: 'bye', dev: a.dev }));
  }
}
