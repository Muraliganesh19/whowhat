// In online mode the auction's hidden heroes must never reach a player's device before they are flipped.
const U = require('./util');
const HEROES = ['Hulk', 'Gamora', 'Loki', 'Spider-Man', 'Captain America', 'Iron Man', 'Vision', 'Thanos', 'Hawkeye', 'Black Widow', 'Black Panther', 'Venom', 'Thor', 'Adam Warlock', 'Scarlet Witch', 'Deadpool', 'Captain Marvel', 'Nebula'];
module.exports = {
  name: 'Online privacy: hidden heroes stay off players\u2019 devices',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(1000);
    await host.click('.mode.on [data-a=mode]'); await U.sleep(300);
    await host.click('[data-a=you][data-t="1"]');
    const room = await U.roomOf(host);
    const c = await browser.newContext({ viewport: { width: 800, height: 800 } });
    await c.addInitScript(() => {           // record every message the player receives
      window.__frames = [];
      const d = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
      Object.defineProperty(WebSocket.prototype, 'onmessage', { configurable: true, get() { return d.get.call(this); },
        set(fn) { this.addEventListener('message', e => { try { window.__frames.push(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); } catch (x) {} }); d.set.call(this, fn); } });
    });
    const player = await c.newPage(); player.on('pageerror', e => errs.push('player: ' + e.message));
    await player.goto(U.playerUrl(ctx, room));
    await U.until(() => player.isVisible('.ptm[data-t="0"]')); await player.click('.ptm[data-t="0"]');
    await U.jump(host, 'r4', { bid: 1 }); await host.keyboard.press('ArrowRight');                       // deal
    for (let i = 0; i < 16; i++) { await host.keyboard.press('ArrowRight'); await host.keyboard.press('Space'); await U.sleep(1300); await host.keyboard.press('ArrowRight'); }   // open, bid from the game screen, next lot
    await U.sleep(500);
    const seen = async () => { const f = await player.evaluate(() => window.__frames.splice(0)); return HEROES.filter(h => f.some(x => x.includes(`"${h}"`))); };
    const count = await player.evaluate(() => window.__frames.length);
    U.assert(count > 20, `player received game messages (${count})`);
    U.assert((await seen()).length === 0, 'no hero names during the auction');
    await host.keyboard.press('ArrowRight'); await U.sleep(600);               // squads, all face down
    U.assert((await seen()).length === 0, 'no hero names while squads are face down');
    const sq = (await U.state(host)).rv.sq.map(q => q.map(x => x.w ? 'WILD' : x.h));
    await host.keyboard.press('ArrowRight'); await U.sleep(800);               // flip the first team (or fill slots)
    const names = await seen(), flipped = (await U.state(host)).rv.flipped;
    const shown = sq.slice(0, flipped).flat(), hidden = sq.slice(flipped).flat().filter(h => h !== 'WILD' && !shown.includes(h));
    U.assert(!hidden.some(h => names.includes(h)), 'unflipped teams\u2019 heroes stay hidden: ' + hidden.filter(h => names.includes(h)).join(', '));
    U.noErrors(errs);
  }
};
