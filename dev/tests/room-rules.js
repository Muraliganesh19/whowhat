// One scripted exchange with a room, played the same way against both servers that have rooms: Cloudflare (npm run test:cf)
// and the same-Wi-Fi server (npm run test:lan). Both must answer alike, so the two can't drift apart. No browser needed.
const sleep = ms => new Promise(r => setTimeout(r, ms));
function assert(ok, msg) { if (!ok) throw new Error(msg); }
const same = (got, want, msg) => assert(JSON.stringify(got) === JSON.stringify(want), `${msg}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);

// A connection that keeps everything it receives. take(n) waits for the next n messages, and none(ms) checks that nothing more comes.
function join(base, room, query) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}api/room/${room}/ws?${new URLSearchParams(query)}`);
  const box = [], c = { ws, box };
  c.raw = []; c.closed = new Promise(ok => { ws.onclose = e => ok({ code: e.code, reason: e.reason }); });
  ws.onmessage = e => { c.raw.push(e.data); box.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data)); };
  c.open = new Promise((ok, no) => { ws.onopen = () => ok(c); ws.onerror = () => no(new Error(`could not connect to room ${room} as ${query.role}`)); });
  c.say = (topic, m) => ws.send(JSON.stringify({ topic, m }));
  c.take = async (n = 1) => { for (let i = 0; i < 150 && box.length < n; i++) await sleep(20); assert(box.length >= n, `${query.role} ${query.dev || ''} waited for ${n} message(s) and got ${JSON.stringify(box)}`); return box.splice(0, n); };
  c.none = async (why, ms = 250) => { await sleep(ms); same(box, [], why); };
  c.leave = async () => { ws.close(1000); await c.closed; };
  return c.open;
}
const refused = p => p.then(() => false, () => true);
const sys = m => ({ topic: 'sys', m });
const KEY = 'aaaaaaaaaaaaaaaaaaaaaaaa', OTHER = 'bbbbbbbbbbbbbbbbbbbbbbbb';

async function exchange(base, { quiet = 0 } = {}) {
  const room = 'T' + [1, 2, 3].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');

  const h = await (await fetch(base + 'api/health')).json();
  assert(h.ok === true && h.rooms === true, 'the server says it has rooms');
  same((await fetch(`${base}api/room/${room}/ws`)).status, 426, 'a room opened as a page');
  same((await fetch(base + 'api/other')).status, 404, 'an unknown /api address');
  assert(await refused(join(base, 'toolong', { role: 'player' })), 'only 4-letter codes are rooms');
  assert(await refused(join(base, room, { role: 'host', key: 'short' })), 'a host needs a proper key');

  // Joining, before and after the host
  const p1 = await join(base, room, { role: 'player', dev: 'phone-1' });
  same(await p1.take(), [sys({ t: 'host', on: false })], 'a player who is early hears there is no host yet');
  const host = await join(base, room, { role: 'host', key: KEY });
  same(await host.take(), [sys({ t: 'roster', devs: [{ dev: 'phone-1', team: -1 }] })], 'the host hears who is waiting');
  same(await p1.take(), [sys({ t: 'host', on: true })], 'the player hears the host arrive');
  const thief = await join(base, room, { role: 'host', key: OTHER });
  same(await thief.closed, { code: 4003, reason: 'Room code taken' }, 'a second host with another key');
  same(thief.box, [], 'the second host learns nothing about the room');
  await host.none('the real host is not disturbed'); await p1.none('and neither is the player');

  // Players' messages are rebuilt from known fields, with the device id of the connection
  p1.say('in', { t: 'hi', id: 'x'.repeat(50), dev: 'phone-2', team: 1, need: 'yes', name: 'A name that is far too long', a: 1.5, ms: 9, evil: '<b>' });
  let [got] = await host.take(); assert(Math.abs(got.m.sat - Date.now()) < 5000, 'stamped with the time it arrived'); delete got.m.sat;
  same(got, { topic: 'in', m: { t: 'hi', id: 'x'.repeat(24), dev: 'phone-1', team: 1, need: 1, name: 'A name that is far' } }, 'hi');
  p1.say('in', { t: 'ans', id: 'a1', team: 99, k: 'r1:3:bonus:and:more', a: 42, ms: 1234, name: 'no' });
  [got] = await host.take(); delete got.m.sat;
  same(got, { topic: 'in', m: { t: 'ans', id: 'a1', dev: 'phone-1', team: -1, need: 0, k: 'r1:3:bonus:a', a: 42, ms: 1234 } }, 'ans');
  p1.say('in', { t: 'bid', id: 'b1', team: 5, k: 'r4:5', a: 7 }); p1.say('in', { t: 'buzz', id: 'z1', team: -2, k: 7 });
  same((await host.take(2)).map(x => { delete x.m.sat; return x.m; }), [{ t: 'bid', id: 'b1', dev: 'phone-1', team: 5, need: 0, k: 'r4:5', a: 7 }, { t: 'buzz', id: 'z1', dev: 'phone-1', team: -1, need: 0 }], 'bid and buzz');

  // The host's state goes to every player as it is, and to players who come later
  const p2 = await join(base, room, { role: 'player', dev: 'phone 2!' });
  same(await p2.take(), [sys({ t: 'host', on: true })], 'a player who comes later hears the host is here'); await p2.none('there is no state yet');
  const state = n => ({ t: 'state', id: 's' + n, n, text: 'é “quotes” \u{1F9B8}', list: [1, { a: null }] });
  host.say('host', state(1));
  same(await p1.take(), [{ topic: 'host', m: state(1) }], 'player 1 gets the state'); same(await p2.take(), [{ topic: 'host', m: state(1) }], 'player 2 too');
  same(p1.raw[p1.raw.length - 1], JSON.stringify({ topic: 'host', m: state(1) }), 'letter for letter');
  const p3 = await join(base, room, { role: 'player', dev: 'phone-3' });
  same(await p3.take(2), [sys({ t: 'host', on: true }), { topic: 'host', m: state(1) }], 'a late player gets the last state at once');
  await host.none('and the host is not asked');

  // What gets dropped, without losing the connection
  p1.say('host', { t: 'state', n: 'HACKED' }); p1.say('sys', { t: 'host', on: false }); p1.say('in', { t: 'explode' }); p1.say('in', 'text');
  p1.ws.send('not json'); p1.ws.send('null'); p1.ws.send(new Uint8Array([1, 2, 3])); p1.ws.send('ping');
  same(await p1.take(), ['pong'], 'a ping is answered');
  host.say('in', { t: 'buzz' }); host.ws.send(JSON.stringify({ topic: 'host', m: { t: 'state', id: 'big', pad: 'x'.repeat(300 * 1024) } })); host.ws.send('ping');
  same(await host.take(), ['pong'], 'only the ping came back: nothing a player made up reached the host');
  await p1.none('nor did any of it reach player 1'); await p2.none('player 2'); await p3.none('or player 3');

  // Values that are not what they should be are left out. This one can't even be turned into text, and that once stopped the server.
  const odd = { toString: null, valueOf: null };
  p2.say('in', { t: 'hi', id: odd, team: odd, need: odd, name: odd, k: odd, a: odd, ms: odd });
  [got] = await host.take(); delete got.m.sat; same(got.m, { t: 'hi', id: '', dev: 'phone2', team: -1, need: 1 }, 'a message made of odd values');
  same(await p2.take(), [{ topic: 'host', m: state(1) }], 'and it asked for the state, so it gets that');

  // Too many messages
  for (let i = 0; i < 90; i++) p3.say('in', { t: 'buzz', id: 'f' + i, team: 2, k: 'r1:0' });
  for (let i = 0; i < 150 && host.box.length < 40; i++) await sleep(20); await sleep(500); same(host.box.length, 40, 'a flood is cut off after 40 messages'); host.box.length = 0;
  p2.say('in', { t: 'buzz', id: 'ok', team: 0, k: 'r1:0' }); same((await host.take())[0].m.dev, 'phone2', 'without slowing anyone else down');

  // Asking for the state again
  p2.say('in', { t: 'hi', id: 'h', team: 0, need: 1 });
  same(await p2.take(), [{ topic: 'host', m: state(1) }], 'a player who asks gets the last state'); same((await host.take())[0].m.need, 1, 'and the host hears it too');

  // Leaving
  await p3.leave(); same(await host.take(), [sys({ t: 'bye', dev: 'phone-3' })], 'the host hears a player leave');
  const again = await join(base, room, { role: 'player', dev: 'phone-1' }); await again.take(2);
  await p1.leave(); await host.none('a phone that is already back on a new connection has not left');
  await again.leave(); same(await host.take(), [sys({ t: 'bye', dev: 'phone-1' })], 'until that one closes too');
  const reload = await join(base, room, { role: 'host', key: KEY });
  same(await reload.take(), [sys({ t: 'roster', devs: [{ dev: 'phone2', team: 0 }] })], 'the host page can open twice, as in a reload'); await p2.take();
  await host.leave(); await p2.none('while one host page is open, the host is here');
  await reload.leave(); same(await p2.take(), [sys({ t: 'host', on: false })], 'the players hear the host leave');
  assert((await (await join(base, room, { role: 'host', key: OTHER })).closed).code === 4003, 'the room still belongs to its host');

  // After a quiet spell Cloudflare has forgotten the last state, so a player who comes back asks, and the host answers.
  const back = await join(base, room, { role: 'host', key: KEY }); await back.take(); await p2.take();
  back.say('host', state(2)); await p2.take();
  if (quiet) await sleep(quiet);
  const p4 = await join(base, room, { role: 'player', dev: 'phone-4' });
  same(await p4.take(), [sys({ t: 'host', on: true })], 'after the quiet spell the host is still there');
  p4.say('in', { t: 'hi', id: 'h4', team: -1, need: 1 });
  const ask = (await back.take())[0]; same([ask.m.dev, ask.m.need], ['phone-4', 1], 'the host is asked'); back.say('host', state(3));
  for (let i = 0; i < 50 && !(p4.box.length && p4.box[p4.box.length - 1].m.n === 3); i++) await sleep(50);
  same(p4.box[p4.box.length - 1], { topic: 'host', m: state(3) }, 'and the player is up to date');
  for (const c of [p2, p4, back]) await c.leave();
}

module.exports = {
  name: 'Room rules: the same exchange on Cloudflare and on the same-Wi-Fi server',
  only: ['cf', 'lan'],
  run: (browser, ctx) => exchange(ctx.base, { quiet: ctx.kind === 'cf' ? 15000 : 0 })         // long enough for a Cloudflare room to fall asleep
};
