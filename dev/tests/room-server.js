// Cloudflare only: the room server keeps rooms owned by their host, ignores fake game state from players,
// tells the host when players join and leave, and catches up a player who reconnects after a quiet spell.
const U = require('./util');
const open = url => new Promise((ok, fail) => {
  const ws = new WebSocket(url);
  ws.onopen = () => ok(ws);
  ws.onerror = () => fail(new Error('could not connect to ' + url));
});
const closed = ws => new Promise(ok => { ws.onclose = e => ok(e.code); });
module.exports = {
  name: 'Room server: host-owned rooms, no fake state, joins and leaves, catching up',
  cfOnly: true,
  async run(browser, ctx) {
    const errs = [];
    const wsBase = ctx.base.replace(/^http/, 'ws') + 'api/room/';
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(800);
    await host.click('.mode.on [data-a=mode]');
    const room = await U.roomOf(host);
    U.assert(await U.until(async () => (await host.textContent('.netst')).includes('Connected to the Who What game server')), 'host is connected to the room server');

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
    for (let i = 0; i < 80; i++) fake.send(JSON.stringify({ topic: 'in', m: { t: 'buzz', team: 1, k: 'r1:0', id: 'b' + i } }));   // a flood, cut off by the rate limit
    U.assert(await U.until(async () => /Shields\s*0\s*1 player/.test(await host.textContent('#board'))), 'host counts the second connection under its team');
    await U.sleep(800);
    U.assert(!(await player.textContent('body')).includes('HACKED'), 'fake game state from a player never reaches other players');
    fake.close(1000);
    U.assert(await U.until(async () => !/Shields\s*0\s*1 player/.test(await host.textContent('#board'))), 'host sees the second connection leave');

    // The room falls asleep after about 10 quiet seconds and forgets the last state, so a returning player has to ask the host for it.
    const onWelcome = async () => (await player.textContent('.mirv')).includes('How tonight works');
    U.assert(await U.until(onWelcome), 'player sees the welcome screen');
    await player.evaluate(() => { window.offline = true; window.socks.forEach(s => s.close()); });
    await host.keyboard.press('ArrowRight'); await host.click('#b-hold'); await U.sleep(15000);         // paused, or the game would move on and send a new screen by itself
    await player.evaluate(() => { window.offline = false; });
    U.assert(await U.until(async () => !(await onWelcome()), 60), 'a player who reconnects after a quiet spell gets the current screen');
    U.assert(await player.isVisible('.held'), 'and sees that the game is paused');
    U.noErrors(errs);
  }
};
