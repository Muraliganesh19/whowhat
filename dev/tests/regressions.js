// Things that went wrong once, or easily could, and should stay right: a saved Trivia Night game, a save with other questions, reloads, team count, buzz keys,
// two buzzes at once, what is in sight on a phone, a finger that scrolls, a lost game screen, narrow screens.
const { devices } = require('playwright');
const U = require('./util');
const LAPTOP = { viewport: { width: 1366, height: 768 } };

// Cinephile used to be Trivia Night, with other rounds and a save of its own. Somebody's players, keys and clocks are still there afterwards. The room is a new
// one: the old page can still be open in another tab, with the old game in the old room
async function before(browser, ctx, errs) {
  const team = (name, i) => ({ name, color: ['#ff4d3d', '#2f8bff', '#25c06a', '#ffb000', '#c45cff', '#13c2cf'][i], key: 'W2ZMGJ'[i], s: { r1: 4, r2: 0, r3: 0, r4: 9, adj: 0 }, coins: 12 });
  const old = { view: 'r1', mode: 'online', auto: true, solo: false, tn: null, n: 3, teams: ['Night Owls', 'Shields', 'Gamma', 'Webheads', 'Mystics', 'Rockets'].map(team), set: { q: 25, a: 12, stage: 9, bid: 8 }, room: 'ABCD', phones: true, hostKey: 'k'.repeat(24), dev: 'd'.repeat(16), you: 1, q: { r1: { i: 3, ph: 'open' } }, au: null };
  const p = await U.newPage(browser, LAPTOP, errs, 'an old save'); await p.goto(ctx.base); await p.evaluate(s => localStorage.setItem('marvel-trivia-night-v1', JSON.stringify(s)), old);
  await p.goto(U.hostUrl(ctx)); await p.waitForSelector('.home'); let s = await U.state(p);
  U.assert(!await p.isVisible('[data-a=resume]') && await p.evaluate(() => localStorage.getItem('marvel-trivia-night-v1')) === null, 'an old game with other rounds is not continued');
  U.assert(s && s.teams.map(t => t.name).join() === 'Night Owls,Stunts,Cameos,Reels,Trailers,Encore' && s.teams[0].key === 'W' && s.teams[0].color === '#ff4d3d' && s.n === 3, 'its players stay: ' + JSON.stringify(s && s.teams.slice(0, 3)));
  U.assert(s.set.q === 25 && s.set.a === 12 && s.set.stage === 9 && s.you === 1 && s.teams.every(t => t.s.movie === 0 && t.coins === undefined), 'and so do the clocks, without the old scores');
  U.assert(/^[A-Z]{4}$/.test(s.room) && s.room !== 'ABCD' && s.hostKey && s.hostKey !== old.hostKey, `in a room of its own: ${s.room}`);
  const { room, hostKey } = s; await p.reload(); await p.waitForSelector('.home'); s = await U.state(p); U.assert(s.teams[0].name === 'Night Owls' && s.room === room && s.hostKey === hostKey, 'all of it is still there the next time');
  await p.click('.mode.lo [data-a=mode]'); await U.choose(p, ['star'], 'anime'); const keys = await p.locator('[data-tk]').evaluateAll(l => l.map(e => e.value)); U.assert(keys[0] === 'W' && /^[A-Z]$/.test(keys[1]) && new Set(keys).size === 3, `2 can't be a buzz key any more, because it picks an answer: ${keys}`);
  await p.click('[data-a=start]'); await p.waitForSelector('#b-hold:visible'); U.assert((await p.innerText('#stage')).includes('Guess the Star'), 'and a game starts with them');

  // A game saved with questions that are gone, as after an update of the page: a new game, and not a broken one
  await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.view = 'star'; s.q.star.ids[2] = 999; localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, U.KEY);
  await p.reload(); await p.waitForSelector('.home'); U.assert(!await p.isVisible('[data-a=resume]'), 'a game whose questions are gone is not continued');
  await p.click('.mode.lo [data-a=mode]'); await U.choose(p, ['star'], 'anime'); U.assert(await p.inputValue('#tn0') === 'Night Owls', 'and its players stay as well');

  // The same for Play again after a game in a genre that is gone
  await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.view = 'final'; s.genre = 'westerns'; localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, U.KEY);
  await p.reload(); await p.click('[data-a=resume]'); await p.click('[data-a=again]'); U.assert(await p.isVisible('.fmt') && (await U.state(p)).step === 1, 'Play again starts from the first step when the genre is gone');
  await p.context().close();
}

async function oneScreen(browser, ctx, errs) {
  const p = await U.newPage(browser, LAPTOP, errs, 'local host');
  await p.goto(U.hostUrl(ctx)); await U.sleep(600);
  for (let w = 320; w <= 1920; w += 40) {                                // home screen never scrolls sideways
    await p.setViewportSize({ width: w, height: 800 });
    const over = await p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollWidth - s.clientWidth; });
    U.assert(over <= 0, `home scrolls sideways by ${over}px at ${w}px wide`);
  }
  await p.setViewportSize(LAPTOP.viewport);

  await p.click('.mode.lo [data-a=mode]'); await U.choose(p);
  await p.fill('#tk0', 'G'); await p.dispatchEvent('#tk0', 'change'); await U.sleep(100);
  await p.fill('#tk1', '2'); await p.dispatchEvent('#tk1', 'change'); U.assert(await p.inputValue('#tk1') === 'P' && (await p.innerText('#toast')).includes('1 to 6 pick an answer'), 'a number that picks an answer can\'t be a buzz key');
  let s = await U.state(p);
  U.assert(s.teams[0].key === 'G' && new Set(s.teams.map(t => t.key)).size === 6, `buzz keys clash: ${s.teams.map(t => t.key)}`);

  await p.click('text=Start the game'); await U.jump(p, 'movie', { bonus: [true] }); for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowRight');
  await p.click('#nav [data-v=setup]'); const go = await p.locator('.gobar [data-a=resume]').boundingBox(), at = [go.x + go.width / 2, go.y + go.height / 2]; await p.mouse.dblclick(...at); s = await U.state(p);
  U.assert(await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[data-a]')?.dataset.a, at) === 'team' && s.q.movie.ph === 'open' && s.q.movie.buzz === null, 'a double click on Continue the game does not buzz for the team that comes up under it');
  await p.keyboard.press('g'); await p.keyboard.press(String(await U.choice(p) + 1));
  await p.click('#nav [data-v=setup]'); await p.fill('#tn0', 'Renamed'); await p.click('text=Continue the game'); s = await U.state(p);
  U.assert(s.view === 'movie' && s.q.movie.ph === 'bonus' && s.teams[0].name === 'Renamed', `Setup comes back to the same question: ${s.view}, ${s.q.movie.ph}`);
  await p.reload(); await p.click('[data-a=resume]');                      // the clocks are not saved, so a reload has to start them again
  U.assert(await U.until(async () => (await U.state(p)).q.movie.i === 1, 80, 300), 'a reload in the middle of an answer does not stop the game');

  // Fewer teams while the last one is picking an answer, and another one is locked out
  await U.until(async () => (await U.state(p)).q.movie.ph === 'open', 40, 100); await p.keyboard.press('p'); await p.keyboard.press(String(await U.choice(p, true) + 1)); await p.keyboard.press('m');
  s = await U.state(p); U.assert(s.q.movie.buzz === 3 && s.q.movie.locked.join() === '1', 'team 4 is picking, and team 2 is locked out');
  await p.click('#nav [data-v=setup]'); await p.click('text=3 teams'); s = await U.state(p); U.assert(s.n === 3 && s.q.movie.ph === 'open' && s.q.movie.buzz === null && s.q.movie.locked.join() === '1' && s.teams[0].s.movie === 3, 'without team 4 the others can buzz again, and keep their scores');
  await p.click('text=2 teams'); await p.click('text=Continue the game'); await p.keyboard.press('g'); await p.keyboard.press(String(await U.choice(p, true) + 1));
  s = await U.state(p); U.assert(s.q.movie.ph === 'done' && s.teams[0].s.movie === 2, `with both teams out the question is over: ${s.q.movie.ph}`);
  await p.context().close();
}

// A phone as the one screen everybody shares, upright and on its side: what counts is in sight without scrolling
async function smallScreen(browser, ctx, errs) {
  const up = devices['iPhone 13'].viewport, p = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'a phone as the screen');
  await p.goto(U.hostUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]'); await U.choose(p, ['movie', 'star'], 'hollywood'); for (const k of ['q', 'a', 'stage']) await U.setClock(p, k, 60); await p.click('[data-a=start]');
  for (const [n, size] of [up, { width: 750, height: 342 }].entries()) {
    await p.setViewportSize(size); const sees = async (what, sels) => { const no = await U.hidden(p, sels); U.assert(no === 0, `${what} in sight on a phone of ${size.width}x${size.height}: ${no} of ${sels} can't be seen`); };
    const pick = async () => { await U.sleep(520); await p.click(`.opt >> nth=${await U.choice(p)}`); };
    await U.jump(p, 'star', { i: n + 1, st: 5 }); await sees('the newest clue is', '.cc.cur'); await p.click('.chip[data-t="1"]'); await sees('the choices and their clock are', '.opt, .stat .clk'); await pick(); await sees('the star is', '.ansb strong');
    await U.jump(p, 'movie', { i: n + 1, bonus: [true, true, true] }); await p.keyboard.press('ArrowRight'); await sees('the clue is', '.clue'); await p.click('.chip[data-t="2"]'); await sees('the choices and their clock are', '.opt, .stat .clk'); await pick(); await sees('the bonus question is', '.stat .big, .opt, .stat .clk');
  }
  await p.context().close();
}

async function ownDevices(browser, ctx, errs) {
  const host = await U.newPage(browser, LAPTOP, errs, 'host');
  await host.goto(U.hostUrl(ctx)); await U.sleep(800); await host.click('.mode.on [data-a=mode]'); await U.choose(host); await U.setClock(host, 'a', 60); await U.setClock(host, 'stage', 60);
  const code = await U.roomOf(host), phones = [];
  for (const t of [0, 1]) {
    const q = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone ' + t);
    if (t === 0) await q.clock.install();
    await q.goto(U.playerUrl(ctx, code)); await U.until(() => q.isVisible(`.ptm[data-t="${t}"]`)); await q.click(`.ptm[data-t="${t}"]`); phones.push(q);
  }
  await host.click('text=Start the game'); await U.jump(host, 'star'); for (let i = 0; i < 2; i++) await host.keyboard.press('ArrowRight');
  for (const q of phones) U.assert(await U.until(async () => (await q.textContent('.pill').catch(() => '')).includes('Buzz')), 'phones show Buzz');
  await Promise.all(phones.map(q => q.evaluate(() => document.querySelector('.pill').click()))); await U.until(async () => (await U.state(host)).q.star.buzz !== null, 60, 100); await U.sleep(500);
  const card = await host.evaluate(() => document.querySelector('.chip').getBoundingClientRect().height);
  U.assert(card < 130, `score cards stay compact, got ${Math.round(card)}px`);          // a demo-slide style once leaked into them
  const { buzz } = (await U.state(host)).q.star, first = phones[buzz], other = phones[1 - buzz];
  U.assert(await U.until(async () => await first.locator('.picks .opt').count() === 6) && await other.locator('.picks').count() === 0, 'of two taps at the same time only the first one counts');
  U.assert(await U.until(async () => (await other.textContent('.pill')).includes('Wait')), 'and the other player is told to wait');

  // Six choices, the scores and the clock all fit on the bar at the bottom of a phone, with room for the game above it
  const at = await first.evaluate(() => ['#pclk', '.pbar', '.picks .opt:last-child'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.bottom].map(Math.round); }).concat([[0, innerHeight]]));   // read in one step: the phone redraws on every update
  U.assert(at[0][1] > at[0][0] && at.slice(0, 3).every(([a, b]) => a >= 0 && b <= at[3][1] + 1), `the clock and every choice are on screen without scrolling: ${JSON.stringify(at)}`);
  U.assert(at[1][0] > at[3][1] * .25, `and the bar leaves room for the game: ${JSON.stringify(at)}`); U.assert(/\d+ seconds/.test(await first.textContent('#pclk')), 'the clock runs');

  // A finger that begins to scroll on a choice doesn't pick it. The browser takes such a press over, and no click follows
  await U.sleep(650); await first.evaluate(() => { for (const type of ['pointerdown', 'pointercancel']) document.querySelector('.picks .opt').dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true })); }); await U.sleep(400);
  U.assert((await U.state(host)).q.star.ph === 'buzz', 'a finger that scrolls over a choice does not pick it');

  // The star's name, and later the fifth clue, are in sight on every phone. The one who started the game can be on one as well
  await host.setViewportSize(devices['iPhone 13'].viewport); await first.click(`.picks .opt >> nth=${await U.choice(host)}`); const all = [host, ...phones];
  for (const p of all) U.assert(await U.until(async () => await p.isVisible('.panel .ansb') && await U.hidden(p, '.panel .ansb strong') === 0, 40, 100), 'the answer is in sight on phones');
  await U.jump(host, 'star', { i: 1, st: 5 }); for (const p of all) U.assert(await U.until(async () => await p.locator('.panel .cc.up').count() === 5 && await U.hidden(p, '.panel .cc.cur') === 0, 40, 100), 'and so is the newest clue');

  U.assert(!(await phones[0].isVisible('#plost')), 'no warning while the game screen is there');
  await host.close(); await phones[0].clock.fastForward(30000);
  U.assert(await U.until(() => phones[0].isVisible('#plost')), 'players are told when the game screen is gone');
}

module.exports = {
  name: 'Regressions: a Trivia Night save, other questions, reloads, team count, keys, two buzzes at once, what is in sight on a phone, lost game screen, narrow screens',
  async run(browser, ctx) {
    const errs = [];
    await Promise.all([before(browser, ctx, errs), oneScreen(browser, ctx, errs), smallScreen(browser, ctx, errs), ownDevices(browser, ctx, errs)]);
    U.noErrors(errs);
  }
};
