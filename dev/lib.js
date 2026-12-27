// Shared helpers: a static file server for ../site and local stand-ins for the public MQTT relays.
const http = require('http');
const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '..', 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

function startServer(port = 8080, root = SITE) {
  const srv = http.createServer((req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch (e) { res.writeHead(400); res.end(); return; }     // '%zz' and the like
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise((ok, no) => { srv.once('error', no); srv.listen(port, () => ok({ port: srv.address().port, close: () => new Promise(done => { srv.closeAllConnections?.(); srv.close(done); }) })); });      // port 0 takes any free one
}

// An MQTT broker over WebSocket, the same protocol the public relays speak.
function startRelay(port) {
  const aedes = require('aedes')();
  const ws = require('websocket-stream');
  const srv = http.createServer();
  ws.createServer({ server: srv }, aedes.handle);
  return new Promise(ok => srv.listen(port, () => ok({ port, close: () => new Promise(done => aedes.close(() => { srv.closeAllConnections?.(); srv.close(done); })) })));
}

module.exports = { startServer, startRelay, SITE };
