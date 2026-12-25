// The same-Wi-Fi server: one small program that gives a game everything it needs from your own computer, with no internet.
// It serves the pages in site/ and runs the rooms, by the same rules as Cloudflare (worker/room.mjs).
// start.mjs runs it for people (npm run lan), and the tests start it themselves.
import http from 'node:http';
import path from 'node:path';
import { isIP } from 'node:net';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomRules, roomOf, PING, PONG } from '../worker/room.mjs';
import { addresses } from './address.mjs';

const SITE = fileURLToPath(new URL('../site', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const BEAT = 8000;                     // a phone that doesn't answer between two checks is gone: noticed after 8 to 16 seconds
const FORGET_AFTER = 3600 * 1000;      // an empty room's code is released after an hour
const MAX_SAID = 1000;                 // messages from one connection between two checks. A page sends a few, and a flood would slow down everyone's buzzes
const MAX_WAITING = 4 * 1024 * 1024;   // a device that stops reading is let go when this much is waiting for it
const MAX_EACH = 100;                  // connections from one address
const MAX_FRAME = 1024 * 1024;         // the rules ignore anything over 256 KB; this only stops someone filling the memory

const pathOf = req => req.url.split('?')[0];
const bare = ip => String(ip || '').replace(/^::ffff:/, '');
const loopback = name => /^(localhost|127(\.\d+){3}|\[::1\])$/.test(name);      // the whole name, because anyone can own 127.example.com
const hostOf = url => { try { return new URL(url).hostname; } catch (e) { return ''; } };
// Is this request from the computer the server runs on? The page there gets told the Wi-Fi address. Checking the name it
// asked for as well stops a website from pointing its own name at this computer and reading the address.
function fromHere(req) {
  const from = bare(req.socket.remoteAddress), name = hostOf('http://' + req.headers.host);
  return (loopback(from) || from === '::1' || from === bare(req.socket.localAddress)) && (loopback(name) || isIP(name) > 0);
}

// Any website that is open in someone's browser can call this server too, and only the server can tell. So a page has to come from
// here, or from another server on this computer, such as VS Code's Live Server. Programs that aren't browsers send no Origin.
const ours = req => { const from = req.headers.origin; return !from || loopback(hostOf(from)) || hostOf(from) === hostOf('http://' + req.headers.host); };

/* ---------- the pages ---------- */
async function page(req, res) {
  const say = (code, text, head = {}) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', ...head }); res.end(req.method === 'HEAD' ? '' : text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(405, 'Not allowed');
  let p; try { p = decodeURIComponent(pathOf(req)); } catch (e) { return say(400, 'Bad address'); }     // '%zz' and the like
  let file = path.join(SITE, p);                                    // join() works out any '..', so the check below sees the real place
  if (/[\0:]/.test(p) || (file !== SITE && !file.startsWith(SITE + path.sep))) return say(404, 'Not found');
  try {
    let s = await stat(file);
    if (s.isDirectory()) {
      // Without the slash at the end, the page's own links (../shared.js) would point to the wrong folder.
      if (!p.endsWith('/')) return say(307, '', { Location: encodeURIComponent(path.basename(file)) + '/' + req.url.slice(pathOf(req).length) });
      file = path.join(file, 'index.html'); s = await stat(file);
    }
    if (!s.isFile()) return say(404, 'Not found');
    const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`, head = { ETag: tag, 'Cache-Control': 'no-cache' };   // always ask, so an edit shows up at once
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    const buf = await readFile(file);
    res.writeHead(200, { ...head, 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': buf.length });
    res.end(req.method === 'HEAD' ? undefined : buf);
  } catch (e) { say(404, 'Not found'); }
}

/* ---------- the server ---------- */
// onGuest(ip) is called the first time each other device shows up.
export async function start({ port, beat = BEAT, onGuest = () => {} }) {
  const rooms = new Map(), guests = new Set(), proven = new Set();       // proven: this computer's addresses that a phone has really used
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME });

  function room(code) {
    let r = rooms.get(code);
    if (!r) {
      const socks = new Set(); let key;
      r = { socks, at: Date.now(), rules: new RoomRules({
        all: role => [...socks].filter(ws => ws.role === role),
        who: ws => ws.who,
        remember: (ws, a) => { ws.who = a; },
        owner: () => key,
        own: k => { key = k; r.hosted = true; }
      }) };
      rooms.set(code, r);
    }
    return r;
  }

  // Nobody is left. The code stays with its host for a while, but the game's last state can go: the host sends it again. A room that never had a host goes at once.
  const emptied = (code, r) => { r.rules.last = null; if (!r.hosted) rooms.delete(code); };

  function met(req) {
    const from = bare(req.socket.remoteAddress);
    if (!from || loopback(from) || from === '::1' || from === bare(req.socket.localAddress)) return;
    proven.add(bare(req.socket.localAddress));
    if (!guests.has(from)) { guests.add(from); onGuest(from); }
  }

  async function health(req, res) {
    const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, page = req.headers.origin;
    if (page && ours(req)) Object.assign(head, { 'Access-Control-Allow-Origin': page, Vary: 'Origin' });
    let lan = [];
    if (fromHere(req)) lan = (await addresses()).map(a => a.ip).sort((a, b) => proven.has(b) - proven.has(a)).map(ip => `http://${ip}:${port}`);
    res.writeHead(200, head); res.end(JSON.stringify({ ok: true, rooms: true, lan }));
  }

  function onRequest(req, res) {
    met(req);
    const p = pathOf(req);
    if (p === '/api/health') return health(req, res);
    if (roomOf(p)) { res.writeHead(426, { Connection: 'close' }); return res.end('Expected a WebSocket'); }
    if (p.startsWith('/api/')) { res.writeHead(404); return res.end('Not found'); }
    page(req, res);
  }

  function onUpgrade(req, socket, head) {
    socket.on('error', () => {});                                     // a phone that vanishes halfway must not stop the server
    met(req);
    const refuse = why => socket.end(`HTTP/1.1 ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy());     // or it stays open for as long as the other end likes
    const code = roomOf(pathOf(req)); if (!code) return refuse('404 Not Found');
    if (!ours(req)) return refuse('403 Forbidden');
    const from = bare(req.socket.remoteAddress); let n = 0; for (const ws of wss.clients) if (ws.from === from) n++;
    if (n >= MAX_EACH) return refuse('503 Service Unavailable');
    const r = room(code);
    const accept = role => {
      let ws; wss.handleUpgrade(req, socket, head, w => { ws = w; });  // calls back at once, or answers the request itself when it is no proper WebSocket request
      if (!ws) throw new Error('not a WebSocket request');
      ws.role = role; ws.from = from; ws.heard = true; ws.said = 0; r.socks.add(ws);
      ws.on('error', () => {});                                        // broken or oversized frames: 'close' follows
      ws.on('pong', () => { ws.heard = true; });
      ws.on('message', (data, binary) => {
        ws.heard = true; if (++ws.said > MAX_SAID) return ws.terminate();
        if (binary) return;
        const text = data.toString();
        if (text === PING) ws.send(PONG); else try { r.rules.message(ws, text); } catch (e) { console.error(e); }      // whatever one device sends, the others play on
        for (const s of r.socks) if (s.bufferedAmount > MAX_WAITING) s.terminate();
      });
      ws.on('close', () => { r.socks.delete(ws); r.at = Date.now(); r.rules.closed(ws); if (!r.socks.size) emptied(code, r); });
      return ws;
    };
    r.rules.open(req.url, accept).then(wrong => { if (wrong) refuse('400 Bad Request'); }, () => socket.destroy());
  }

  // Phones that leave the Wi-Fi or fall asleep never say goodbye. A browser answers these checks by itself, even with the page in the background.
  const timer = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.heard) { ws.terminate(); continue; } ws.heard = false; ws.said = 0; ws.ping(); }
    for (const [code, r] of rooms) if (!r.socks.size && Date.now() - r.at > FORGET_AFTER) rooms.delete(code);
  }, beat);

  // Every IPv4 address, so phones get in, and [::1], because "localhost" can mean that too. Not every IPv6 address: those
  // can be reached from the internet on some networks.
  const servers = [];
  const close = async () => {
    clearInterval(timer);
    for (const ws of wss.clients) ws.close(1001, 'The server stopped');
    await new Promise(r => setTimeout(r, 50));
    for (const ws of wss.clients) ws.terminate();
    await Promise.all(servers.map(s => new Promise(ok => { s.close(ok); s.closeAllConnections(); })));
  };
  for (const host of ['0.0.0.0', '::1']) {
    const s = http.createServer(onRequest); s.on('upgrade', onUpgrade);
    try {
      await new Promise((ok, no) => { s.once('error', no); s.listen({ port, host }, ok); });
      servers.push(s);
    } catch (e) {
      if (host === '::1' && e.code !== 'EADDRINUSE') continue;        // no IPv6 on this computer
      await close(); throw e;
    }
  }
  return { port, close };
}
