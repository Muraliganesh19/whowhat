// The same-Wi-Fi server by itself, with no browser: which address it gives, who may talk to it, what it survives, and how it starts and stops.
const http = require('http');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const Raw = require('ws');
const U = require('./util');

// Network cards as os.networkInterfaces() lists them, the address that goes to the internet, and the one that phones can reach
const card = (address, mac = 'a4:c3:f0:11:22:33', netmask = '255.255.255.0') => ({ address, mac, netmask, family: 'IPv4', internal: address.startsWith('127.') });
const CARDS = [
  ['Linux with Docker', { lo: [card('127.0.0.1')], docker0: [card('172.17.0.1', '7e:11:22:33:44:55')], 'br-1a2b3c': [card('172.18.0.1')], wlo1: [card('192.168.1.40')] }, '192.168.1.40', '192.168.1.40'],
  ['a cable and Wi-Fi: phones are on the Wi-Fi', { enp3s0: [card('192.168.1.7')], wlp2s0: [card('192.168.1.8')] }, '192.168.1.7', '192.168.1.8'],
  ['only a cable', { enp3s0: [card('192.168.1.7')] }, '192.168.1.7', '192.168.1.7'],
  ['a Mac with a VPN on', { en0: [card('192.168.1.9')], utun4: [card('10.8.0.6', undefined, '255.255.255.255')], bridge100: [card('192.168.64.1')] }, '10.8.0.6', '192.168.1.9'],
  ['a Mac that shares its connection', { bridge100: [card('192.168.2.1')], en7: [card('10.1.1.5')] }, '10.1.1.5', '192.168.2.1'],
  ['Windows with WSL, VirtualBox and VMware', { 'vEthernet (WSL)': [card('172.28.32.1', '00:15:5d:01:02:03')], 'Ethernet 3': [card('192.168.56.1', '0a:00:27:00:00:05')], 'VMware Network Adapter VMnet8': [card('192.168.80.1', '00:50:56:c0:00:08')], 'Wi-Fi': [card('192.168.0.12')] }, '192.168.0.12', '192.168.0.12'],
  ['Windows with a work VPN that names itself like a cable', { 'Ethernet 3': [card('10.20.30.40', '00:05:9a:3c:7a:00')], Ethernet: [card('192.168.0.12')] }, '10.20.30.40', '192.168.0.12'],
  ['Windows where Hyper-V took over the only card', { 'vEthernet (External)': [card('192.168.0.12')], 'Ethernet 2': [card('169.254.10.20')] }, '192.168.0.12', '192.168.0.12'],
  ['a Windows hotspot', { 'Local Area Connection* 10': [card('192.168.137.1')], Ethernet: [card('10.0.0.5')] }, '10.0.0.5', '192.168.137.1'],
  ['no network', { lo: [card('127.0.0.1')], docker0: [card('172.17.0.1')] }, '', undefined]
];

const get = (port, path, headers = {}) => new Promise((ok, no) => http.get({ port, host: '127.0.0.1', path, headers }, r => { let text = ''; r.on('data', d => { text += d; }); r.on('end', () => ok({ code: r.statusCode, allowed: r.headers['access-control-allow-origin'], text })); }).on('error', no));
const health = async (port, headers) => { const r = await get(port, '/api/health', headers); return { ...r, ...JSON.parse(r.text) }; };
// A WebSocket request by hand, because WebSocket itself can't choose its Origin. Resolves with the status code and the socket, which stays open when the server hangs up.
const ask = (port, code, headers = {}) => new Promise((ok, no) => {
  const s = net.connect({ port, host: '127.0.0.1', allowHalfOpen: true }, () => s.write([`GET /api/room/${code}/ws?role=player HTTP/1.1`, 'Host: ' + (headers.Host || 'localhost:' + port), 'Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Version: 13', 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==', ...(headers.Origin ? ['Origin: ' + headers.Origin] : []), '', ''].join('\r\n')));
  s.once('data', d => ok({ s, status: Number(String(d).split(' ')[1]) })); s.on('error', no);
});

async function starts() {        // npm run lan, as people run it
  const port = await U.freePort();
  const run = () => {
    const c = spawn(process.execPath, [path.join(__dirname, '../../lan/start.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] }), r = { c, log: '', code: null };
    c.stdout.on('data', d => { r.log += d; }); c.stderr.on('data', d => { r.log += d; }); c.on('exit', code => { r.code = code === null ? 'killed' : code; }); return r;
  };
  const one = run();
  try {
    U.assert(await U.until(() => one.log.includes('Ctrl+C stops it'), 80, 100) && one.log.includes(`http://localhost:${port}`), 'npm run lan says where to go: ' + one.log);
    const two = run(); U.assert(await U.until(() => two.code !== null, 80, 100) && two.code === 0 && two.log.includes('already running'), 'started twice, it says that it is already running: ' + two.log);
    const { s, status } = await ask(port, 'NOPE5'); U.assert(status === 404, 'a wrong room address is refused'); s.on('error', () => {});     // and that connection stays open on this side
    if (process.platform !== 'win32') { one.c.kill('SIGINT'); U.assert(await U.until(() => one.code !== null, 50, 100) && one.code === 0 && one.log.includes('Stopped.'), 'Ctrl+C stops it, whatever is still connected'); }
    s.destroy();
  } finally { one.c.kill('SIGKILL'); }
}

module.exports = {
  name: 'The same-Wi-Fi server itself: the address it gives, other websites, its files, floods, phones that vanish, starting and stopping',
  only: ['lan'],
  async run(browser, ctx) {
    const { rank } = await import('../../lan/address.mjs'), { start } = await import('../../lan/server.mjs'), port = Number(new URL(ctx.base).port), bye = ({ s }) => s.destroy();
    for (const [what, cards, out, want] of CARDS) { const got = (rank(cards, out)[0] || {}).ip; U.assert(got === want, `${what}: phones can reach ${want}, not ${got}`); }

    // Other websites. A page from here or from another server on this computer may ask, and a program without an Origin too.
    const mine = await health(port); U.assert(Array.isArray(mine.lan), 'the server says it is the same-Wi-Fi one');
    for (const [from, ok] of [[`http://localhost:${port}`, true], ['http://127.0.0.1:5500', true], ['http://evil.example', false], ['http://127.evil.example', false], ['null', false]]) {
      U.assert((await health(port, { Origin: from })).allowed === (ok ? from : undefined), `${from} ${ok ? 'may' : 'may not'} read the address`);
      const r = await ask(port, 'TOWN', { Origin: from }); U.assert(r.status === (ok ? 101 : 403), `${from} ${ok ? 'gets' : 'doesn’t get'} into a room: ${r.status}`); bye(r);
    }
    for (const name of ['evil.example', '127.evil.example']) U.assert(!(await health(port, { Host: name + ':' + port })).lan.length, name + ', pointed at this computer, isn’t told its address');
    for (const p of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/lan/server.mjs', '/index.html:x', '/math/%00']) U.assert((await get(port, p)).code === 404, 'only the files in site/ can be read, not ' + p);
    U.assert((await get(port, '/math?room=MABC')).code === 307 && (await get(port, '/shared.js')).code === 200 && (await get(port, '/%zz')).code === 400, 'the pages themselves can');

    // One device that never stops sending is let go, and the others play on
    const room = 'TFLD', url = `${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?`, open = q => new Promise((ok, no) => { const ws = new WebSocket(url + q); ws.onopen = () => ok(ws); ws.onerror = no; });
    const host = await open('role=host&key=' + 'k'.repeat(24)), heard = []; host.onmessage = e => heard.push(JSON.parse(e.data));
    const good = await open('role=player&dev=good'), bad = await open('role=player&dev=bad'); let gone = false; bad.onclose = () => { gone = true; };
    for (let i = 0; i < 3000; i++) bad.send('ping');
    U.assert(await U.until(() => gone, 50, 100), 'a flood of pings ends that connection');
    good.send(JSON.stringify({ topic: 'in', m: { t: 'buzz', id: 'after', k: 'r1:0' } })); U.assert(await U.until(() => heard.some(x => x.m.id === 'after'), 20, 100), 'and a buzz still gets through');
    host.close(); good.close();

    // A phone that walked out of the Wi-Fi says nothing any more, not even goodbye
    const p2 = await U.freePort(), srv = await start({ port: p2, beat: 200 });
    try {
      const sys = [], h = new WebSocket(`ws://127.0.0.1:${p2}/api/room/TGNE/ws?role=host&key=${'k'.repeat(24)}`); h.onmessage = e => sys.push(JSON.parse(e.data).m); await new Promise(ok => { h.onopen = ok; });
      const phone = new Raw(`ws://127.0.0.1:${p2}/api/room/TGNE/ws?role=player&dev=gone`, { autoPong: false }); phone.on('error', () => {}); await new Promise(ok => phone.on('open', ok));
      U.assert(await U.until(() => sys.some(m => m.t === 'bye' && m.dev === 'gone'), 40, 100), 'the game screen hears that a silent phone is gone');
      await U.sleep(500); U.assert(h.readyState === 1, 'and one that answers stays'); h.close();
    } finally { await srv.close(); }
    await starts();
  }
};
