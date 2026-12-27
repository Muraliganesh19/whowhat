// Not for the public relays: a room server keeps rooms owned by their host, ignores fake game state from players,
// tells the host when players join and leave, and catches up a player who reconnects after a quiet spell.
const U = require('./util');
const open = url => new Promise((ok, fail) => {
  const ws = new WebSocket(url);
  ws.onopen = () => ok(ws);
  ws.onerror = () => fail(new Error('could not connect to ' + url));
});
const closed = ws => new Promise(ok => { ws.onclose = e => ok(e.code); });
const ONLINE = /^Connected(\.| to the Who What) .*game server/;      // what the setup screen says
// The server can miss a request, be too busy for the next one, and take long to answer the one after that. None of this is a no: a page that went to
// the public relays would be there alone.
async function slowServer(browser, ctx, errs) {
  const away = []; let answer = null, go;
  const slow = async (label, url) => {
    const p = await U.newPage(browser, { viewport: { width: 1000, height: 800 } }, errs, label); let asked = 0;
    await p.routeWebSocket(u => !u.pathname.startsWith('/api/room/'), w => { away.push(w.url()); w.close(); });
    await p.route('**/api/health', async r => { const n = ++asked; if (n === 1) return r.abort(); if (n === 2) return r.fulfill({ status: 503, body: 'busy' }); await (answer || U.sleep(3500)); await r.continue().catch(() => {}); });
    await p.goto(url); return p;
  };
  const h = await slow('host with a slow server', U.hostUrl(ctx)); await h.click('.mode.on [data-a=mode]'); await U.choose(h);
  U.assert(await h.textContent('.netst') === 'Connecting…' && !await h.isVisible('#wifi-a'), 'setup says that it is connecting, and doesn’t ask for this computer’s address before the server has answered');
  const p = await slow('player with a slow server', U.playerUrl(ctx, await U.roomOf(h)));
  U.assert((await p.innerText('#stage')).includes('Connecting…'), 'a player sees that the page is connecting');
  U.assert(await U.until(async () => away.length || ONLINE.test(await h.textContent('.netst'))) && !away.length, 'a slow server is waited for, and nobody goes to the public relays: ' + away);
  U.assert(await U.until(() => p.isVisible('.ptm[data-t="0"]')), 'and the player gets into the game'); await p.click('.ptm[data-t="0"]'); await h.click('text=Start the game');

  // The game screen is opened again, and someone goes on with the game before the server has answered. Nobody else can play yet, so the game waits
  answer = new Promise(ok => { go = ok; }); await h.reload(); await h.click('[data-a=resume]');
  U.assert(await U.until(async () => await h.isVisible('.held') && (await h.textContent('.held')).includes('Connection lost')), 'a game that goes on before there is a connection waits for it');
  go(); U.assert(await U.until(async () => !await h.isVisible('.held')), 'and then goes on by itself');
  U.assert(await U.until(async () => !(await p.innerText('body')).includes('The game is paused')), 'also for the player'); U.assert(!away.length, 'nobody went to the public relays: ' + away);
}
module.exports = {
  name: 'Room server: host-owned rooms, no fake state, joins and leaves, catching up',
  only: ['cf', 'lan'],
  async run(browser, ctx) {
    const errs = [];
    const wsBase = ctx.base.replace(/^http/, 'ws') + 'api/room/';
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(800);
    await host.click('.mode.on [data-a=mode]'); await U.choose(host);
    const room = await U.roomOf(host);
    U.assert(await U.until(async () => ONLINE.test(await host.textContent('.netst'))), 'host is connected to the room server');

    const thief = await open(`${wsBase}${room}/ws?role=host&key=someone-elses-key-123`);
    U.assert(await closed(thief) === 4003, 'a different host key is turned away with code 4003');

    const player = await U.newPage(browser, { viewport: { width: 800, height: 800 } }, errs, 'player');
    await player.addInitScript(() => {                                     // lets the test cut this player's connection and hold it down
      const Real = window.WebSocket; window.socks = [];
      window.WebSocket = class extends Real { constructor(u) { if (window.offline) throw new Error('offline'); super(u); window.socks.push(this); } };
    });
    await player.goto(U.playerUrl(ctx, room));
    await U.until(() => player.isVisible('.ptm[data-t="0"]')); await player.click('.ptm[data-t="0"]');
    await host.click('text=Start the game');
    U.assert(await U.until(async () => (await host.textContent('#board')).includes('1 player')), 'host sees the player join');

    const fake = await open(`${wsBase}${room}/ws?role=player&dev=intruder`);
    fake.send(JSON.stringify({ topic: 'in', m: { t: 'hi', team: 1, id: 'x1' } }));
    fake.send(JSON.stringify({ topic: 'host', m: { t: 'state', ts: 9e15, v: 'final', n: 2, mode: 'online', teams: [{ n: 'HACKED', c: '#000', s: 999 }, { n: 'HACKED', c: '#000', s: 999 }] } }));
    for (let i = 0; i < 80; i++) fake.send(JSON.stringify({ topic: 'in', m: { t: 'buzz', team: 1, k: 'm:0', id: 'b' + i } }));   // a flood, cut off by the rate limit
    U.assert(await U.until(async () => /Stunts\s*0\s*1 player/.test(await host.textContent('#board'))), 'host counts the second connection under its team');
    await U.sleep(800);
    U.assert(!(await player.textContent('body')).includes('HACKED'), 'fake game state from a player never reaches other players');
    fake.close(1000);
    U.assert(await U.until(async () => !/Stunts\s*0\s*1 player/.test(await host.textContent('#board'))), 'host sees the second connection leave');

    // The room falls asleep after about 10 quiet seconds and forgets the last state, so a returning player has to ask the host for it.
    const onWelcome = async () => (await player.textContent('.mirv')).includes('How tonight works');
    U.assert(await U.until(onWelcome), 'player sees the welcome screen');
    await player.evaluate(() => { window.offline = true; window.socks.forEach(s => s.close()); });
    await host.keyboard.press('ArrowRight'); await host.click('#b-hold');         // paused, or the game would move on and send a new screen by itself
    await Promise.all([U.sleep(15000), slowServer(browser, ctx, errs)]);
    await player.evaluate(() => { window.offline = false; });
    U.assert(await U.until(async () => !(await onWelcome()), 60), 'a player who reconnects after a quiet spell gets the current screen');
    U.assert(await player.isVisible('.held'), 'and sees that the game is paused');
    U.noErrors(errs);
  }
};
