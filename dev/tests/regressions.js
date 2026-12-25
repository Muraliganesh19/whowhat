// Bugs that were fixed once and should stay fixed: old saves, reloads, team count, buzz keys, tied bids, the phone auction bar, a lost game screen, narrow screens.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Regressions: old saves, reloads, team count, keys, tied bids, phone auction bar, lost game screen, narrow screens',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'local host');
    await p.goto(U.hostUrl(ctx)); await U.sleep(600);
    for (let w = 320; w <= 1920; w += 40) {                                // home screen never scrolls sideways
      await p.setViewportSize({ width: w, height: 800 });
      const over = await p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollWidth - s.clientWidth; });
      U.assert(over <= 0, `home scrolls sideways by ${over}px at ${w}px wide`);
    }
    await p.setViewportSize({ width: 1366, height: 768 });

    await p.click('.mode.lo [data-a=mode]'); await U.sleep(200);
    await p.fill('#tk0', 'G'); await p.dispatchEvent('#tk0', 'change'); await U.sleep(100);
    let s = await U.state(p);
    U.assert(s.teams[0].key === 'G' && new Set(s.teams.map(t => t.key)).size === 6, `buzz keys clash: ${s.teams.map(t => t.key)}`);

    await p.click('text=Start the game'); for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');
    await p.keyboard.press('g'); await p.keyboard.press(String(await U.choice(p, 'Thor') + 1));
    await p.click('#nav [data-v=setup]'); await p.fill('#tn0', 'Renamed'); await p.click('text=Continue the game'); s = await U.state(p);
    U.assert(s.view === 'r1' && s.q.r1.ph === 'bonus' && s.teams[0].name === 'Renamed', `Setup comes back to the same question: ${s.view}, ${s.q.r1.ph}`);
    await p.reload(); await p.click('[data-a=resume]');                      // the clocks are not saved, so a reload has to start them again
    U.assert(await U.until(async () => (await U.state(p)).q.r1.i === 1, 80, 300), 'a reload in the middle of an answer does not stop the game');
    await p.evaluate(() => { const k = 'marvel-trivia-night-v1', s = JSON.parse(localStorage.getItem(k)); delete s.auto; delete s.dev; delete s.you; s.set.a = 5; s.view = 'r1'; s.teams.forEach(t => { t.s.adj = 0; }); for (const q of Object.values(s.q)) { delete q.opts; delete q.tried; } Object.assign(s.q.r1, { ph: 'buzz', buzz: 1 }); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; });
    await p.reload(); await p.click('[data-a=resume]'); s = await U.state(p);   // saved when a person was the host, in the middle of a buzz
    U.assert(s.q.r1.ph === 'open' && s.set.a === 10, `a game saved by the old version opens the buzzers again: ${s.q.r1.ph}, ${s.set.a}`);
    await p.keyboard.press('p'); U.assert(await p.locator('.opt').count() === 4, 'and carries on with choices');

    await U.jump(p, 'r4'); await p.keyboard.press('ArrowRight'); await U.sleep(100);
    await p.evaluate(() => { const k = 'marvel-trivia-night-v1', s = JSON.parse(localStorage.getItem(k)); s.teams[0].s.r4 = 15; s.teams[0].s.r1 = 3; localStorage.setItem(k, JSON.stringify(s)); });
    await p.reload(); await U.sleep(500); await p.click('[data-a=resume]'); await p.click('#nav [data-v=setup]');
    await p.click('text=3 teams'); await p.click('[data-a=ok]'); s = await U.state(p);
    U.assert(s.au === null && s.teams[0].s.r4 === 0 && s.teams[0].s.r1 === 3, 'a new team count clears auction points and keeps the rest');
    await p.close();

    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(800); await host.click('.mode.on [data-a=mode]'); await U.sleep(300);
    const code = await U.roomOf(host), phones = [];
    for (const t of [0, 1]) {
      const q = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone ' + t);
      if (t === 0) await q.clock.install();
      await q.goto(U.playerUrl(ctx, code)); await U.until(() => q.isVisible(`.ptm[data-t="${t}"]`)); await q.click(`.ptm[data-t="${t}"]`); phones.push(q);
    }
    await U.jump(host, 'r4'); await host.keyboard.press('ArrowRight'); await U.sleep(200); await host.keyboard.press('ArrowRight');
    for (const q of phones) U.assert(await U.until(async () => (await q.textContent('.pill')).includes('Bid 1')), 'phones show Bid 1');
    await Promise.all(phones.map(q => q.evaluate(() => document.querySelector('.pill').click()))); await U.until(async () => (await U.state(host)).au.bids.length, 60, 100); await U.sleep(500);
    const card = await host.evaluate(() => document.querySelector('.chip').getBoundingClientRect().height);
    U.assert(card < 130, `score cards stay compact, got ${Math.round(card)}px`);          // a demo-slide style once leaked into them
    const bids = (await U.state(host)).au.bids;
    U.assert(bids.length === 1 && bids[0].a === 1, `two taps on "Bid 1" should make one bid of 1, got ${JSON.stringify(bids)}`);
    const other = phones[1 - bids[0].t];
    U.assert(await U.until(async () => (await other.textContent('.pill')).includes('Bid 2')), 'the slower player is offered Bid 2');
    await other.click('.pill');
    U.assert(await U.until(async () => (await U.state(host)).au.bids.length === 2), 'and can still bid it');

    const bar = await phones[0].innerText('.pbar');
    U.assert(/30 coins · max bid 27/.test(bar) && /Coins left/.test(bar) && /\d+ seconds/.test(bar), 'the phone bar shows coins, max bid and the clock: ' + bar.replace(/\s+/g, ' '));
    const clock = await phones[0].evaluate(() => { const r = document.querySelector('#pclk').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, screen: innerHeight }; }); // read in one step: the phone redraws on every update
    U.assert(clock.bottom > clock.top && clock.top >= 0 && clock.bottom <= clock.screen, `the bid clock is on screen without scrolling: ${JSON.stringify(clock)}`);

    U.assert(!(await phones[0].isVisible('#plost')), 'no warning while the game screen is there');
    await host.close(); await phones[0].clock.fastForward(30000);
    U.assert(await U.until(() => phones[0].isVisible('#plost')), 'players are told when the game screen is gone');
    U.noErrors(errs);
  }
};
