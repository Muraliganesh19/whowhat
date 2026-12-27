// Who Da Contri? on one screen: the clues come by themselves, the first to buzz picks a country, and the app keeps the scores.
const U = require('./util');
const COUNTRIES = require('../../site/contri/questions');
const PHOTOS = require('../../site/contri/photos');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-contri-v1')));

// Six players in one window, without scrolling: the pictures, the countries and everyone's buzzer, before and after a buzz. Nothing moves meanwhile.
async function fits(browser, ctx, width, height, touch) {
  const errs = [], say = m => `${width}x${height}: ${m}`, p = await U.newPage(browser, { viewport: { width, height }, hasTouch: touch, isMobile: touch }, errs, say('page'));
  await p.goto(U.contriUrl(ctx)); await p.click('[data-a=mode][data-m=local]'); for (let k = 0; k < 4; k++) await p.click('[data-a=addp]');
  await p.fill('#ln3', 'Venkatanarasimhan'); await p.click('[data-a=set][data-k=secs][data-v="15"]'); await p.click('[data-a=start]');
  U.assert(await U.until(async () => { const g = (await state(p)).g; return g && g.ph === 'open'; }, 60, 100), say('the first round opens')); await U.sleep(600);
  await p.evaluate(() => { const g = S.g, q = g.qs[g.i]; q.opts = ['Bosnia and Herzegovina', 'Trinidad and Tobago', 'Papua New Guinea', q.c]; q.a = 3; render(); });       // the longest names there are
  // where everything is, without the little lift that the card of whoever buzzed gets
  const place = () => p.evaluate(() => [...document.querySelectorAll('.pic, .pad>*, .ply')].map(e => Math.round(e.getBoundingClientRect().top - new DOMMatrix(getComputedStyle(e).transform).m42)).join()), all = async why => { for (const x of ['.pic', '.pad>*', '.ply', '.clk']) U.assert(await U.hidden(p, x) === 0, say(`${why}, ${x} is in sight`)); };
  await all('before a buzz'); const was = await place(), small = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.pic')].map(e => e.getBoundingClientRect().height))); U.assert(small >= 60, say(`the pictures are big enough: ${small}`));
  const card = i => p.locator('.ply').nth(i); touch ? await card(3).tap() : await card(3).click(); U.assert((await state(p)).g.ph === 'buzz', say('a buzz'));
  await all('after it'); U.assert(await place() === was && (await p.textContent('.low .verd')).startsWith('Venkatanarasimhan, pick the country!'), say(`everything stays where it was: ${was}, now ${await place()}`));
  await U.sleep(600); const b = p.locator('.pad [data-d="0"]'); touch ? await b.tap() : await b.click();
  U.assert(await U.until(async () => (await state(p)).g.ph === 'open', 20, 100) && (await p.textContent('.verd')).startsWith('Bosnia and Herzegovina is not it. Venkatanarasimhan loses a point'), say('a wrong pick: ' + await p.textContent('.low')));
  await all('after a wrong pick'); U.assert(await place() === was, say(`the buzzers stay where they were: ${was}, now ${await place()}`)); await U.sleep(600);
  for (const n of [1, 2]) { await p.click('[data-a=skip]'); U.assert((await state(p)).g.clue === n, say('the next clue')); await U.sleep(600); } await all('with all clues'); await p.click('[data-a=skip]'); await p.waitForSelector('.ans'); await U.sleep(200);
  for (const x of ['.ans', '.pic', '.ply', '#nxt']) U.assert(await U.hidden(p, x) === 0, say(`with the answer, ${x} is in sight`));
  U.assert(await p.evaluate(() => { const x = document.querySelector('#stage'); return x.scrollWidth <= x.clientWidth; }), say('no sideways scroll'));
  U.noErrors(errs); await p.context().close();
}

module.exports = {
  name: 'Who Da Contri? on one screen: buzzing with keys and taps, right, wrong and too slow, the clues wait for a buzz, a pause, playing alone, and six players in a small window',
  async run(browser, ctx) {
    await Promise.all([this.game(browser, ctx), fits(browser, ctx, 1366, 625, false), fits(browser, ctx, 390, 664, true), fits(browser, ctx, 360, 640, true), fits(browser, ctx, 844, 390, true)]);
  },
  async game(browser, ctx) {
    const errs = [], sockets = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'screen'); p.on('websocket', w => sockets.push(w.url()));
    await p.goto(U.contriUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]'); await p.click('[data-a=addp]');
    let s; const pts = () => s.players.map(x => x.pts).join();
    U.assert((await p.locator('.plist kbd').allTextContents()).join('') === 'QPZ' && /buzz/i.test(await p.textContent('.poster')) && /5 seconds/.test(await p.textContent('.how')), 'everyone has a key to buzz with');
    await p.fill('#ln0', 'Asha <b>'); await p.fill('#ln1', 'Ravi'); await p.fill('#ln2', 'Mei'); await p.keyboard.press('Tab');
    await p.click('[data-a=set][data-k=n][data-v="5"]'); await p.click('[data-a=set][data-k=secs][data-v="5"]'); await p.click('[data-a=start]');

    const open = async i => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `round ${i + 1} should open`); await U.sleep(600); return s.g.qs[i]; };
    const ph = async (want, why) => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.ph === want; }, 70, 100), `${why}: ${s.g && s.g.ph}`); if (want === 'done') await U.sleep(600); };      // presses in the first half second of an answer don't count
    const clue = async (n, why) => U.assert(await U.until(async () => { s = await state(p); return s.g.clue === n; }, 70, 100), why), clear = () => p.locator('.pic [src^="img/"]').count();
    const card = i => p.locator(`.ply[data-b="${i}"]`), other = q => [0, 1, 2, 3].filter(i => i !== q.a);

    // 1: a wrong pick on the first clue, and a right one on the second. The clues wait while someone picks
    let q = await open(0); U.assert(await clear() === 1 && await p.locator('.pad span').count() === 4 && await p.locator('.pad button').count() === 0, 'everyone can read the countries, but nobody can pick before buzzing');
    await p.keyboard.press(String(q.a + 1)); U.assert((await state(p)).g.ph === 'open' && (await state(p)).g.ans.length === 0, 'also not with a number key');
    await p.keyboard.press('q'); await ph('buzz', 'the key buzzes'); const used = s.g.used;
    U.assert(await clear() === 1 && (await p.textContent('.low .verd')) === 'Asha <b>, pick the country!' && await card(1).isDisabled() && await p.locator('[data-a=skip]').count() === 0, 'the picture stays in sight, the screen says who buzzed, and nobody else can buzz');
    await U.sleep(4300); U.assert((await state(p)).g.clue === 0 && (await state(p)).g.ph === 'buzz', 'no clue comes while someone picks'); const no = other(q);
    await p.keyboard.press(String(no[0] + 1)); await ph('open', 'after a wrong pick the others go on');
    U.assert(pts() === '-1,0,0' && await card(0).isDisabled() && (await p.textContent('.verd')) === `${COUNTRIES.the(q.opts[no[0]]).replace(/^t/, 'T')} is not it. Asha <b> loses a point and sits this round out.` && (await p.textContent('.pad .out')) === q.opts[no[0]], 'wrong costs a point, and that country is crossed out: ' + pts());
    U.assert(Math.abs(s.g.at - (s.g.seen - used)) < 50, 'the clock goes on where it stopped'); await U.sleep(600); await p.keyboard.press('q'); U.assert((await state(p)).g.ph === 'open', 'no second try');
    await clue(1, 'the food comes'); U.assert(await clear() === 2 && (await p.textContent('.qh .tag')) === '★ 2 points', 'for 2 points');
    await card(1).click(); await ph('buzz', 'a tap on the name buzzes too'); await U.sleep(300); U.assert(await p.locator('.pad button').count() === 3, 'three countries are left'); await p.click(`.pad [data-d="${q.a}"]`); await ph('done', 'a right pick ends the round');
    U.assert(pts() === '-1,2,0' && (await p.textContent('.ans')) === `It’s ${COUNTRIES.the(q.c)}!` && await clear() === 3 && (await p.textContent('.ply.won small')) === '+2' && (await p.textContent('.pad .ok')) === q.c && (await p.locator('.ply em').allTextContents()).join() === '-1,2,0', 'right on the second clue is 2 points: ' + pts());

    // 2: nobody picks in time, then the last clue for 1 point, with a buzz just before the time is up: the others still get 5 seconds after it
    await p.keyboard.press('ArrowRight'); q = await open(1); await p.keyboard.press('z'); await ph('buzz', 'Mei buzzes'); const t0 = Date.now(); await ph('open', 'and picks nothing'); U.assert(Date.now() - t0 > 4000 && Date.now() - t0 < 5800 && pts() === '-1,2,-1' && (await p.textContent('.verd')).startsWith('Out of time: Mei loses a point'), `too slow costs a point as well, after 5 seconds: ${pts()}, ${Date.now() - t0}`);
    await p.click('[data-a=skip]'); await clue(1, 'the button brings the next clue'); await U.sleep(600); await p.click('[data-a=skip]'); await clue(2, 'and the last one'); await U.sleep(4000);
    await p.keyboard.press('p'); await ph('buzz', 'Ravi buzzes'); await p.keyboard.press(String(other(q)[0] + 1)); await ph('open', 'wrong'); const el = Date.now() - s.g.at; U.assert(s.g.clue === 2 && el >= 9900 && el < 11000 && await clear() === 3, `there are 5 more seconds, and no clue is hidden again: ${el}`);
    await U.sleep(600); await p.keyboard.press('q'); await ph('buzz', 'Asha buzzes'); await p.keyboard.press(String(q.a + 1)); await ph('done', 'right'); U.assert(pts() === '0,1,-1', 'right on the last clue is 1 point: ' + pts());

    // 3: everyone is wrong
    await p.keyboard.press('ArrowRight'); q = await open(2); for (const [k, i] of ['q', 'p', 'z'].map((k, i) => [k, other(q)[i]])) { await p.keyboard.press(k); await ph('buzz', k + ' buzzes'); await p.keyboard.press(String(i + 1)); await U.sleep(650); }
    await ph('done', 'nobody is left'); U.assert(pts() === '-1,0,-2' && s.g.win === null && await p.locator('.pad .ok').count() === 1, 'everyone loses a point: ' + pts());

    // 4: a pause brings another country, because people have seen this one
    await p.keyboard.press('ArrowRight'); const old = await open(3); await p.keyboard.press('Space'); await ph('ready', 'Space pauses'); const paused = await p.textContent('.game'); U.assert(s.g.hold && s.g.qs[3].c !== old.c && await p.locator('.pic').count() === 0 && ![...old.opts, ...s.g.qs[3].opts].some(x => paused.includes(x)), 'and hides the round, without giving away the next one');
    await p.keyboard.press('Space'); q = await open(3); U.assert(s.g.clue === 0 && await clear() === 1 && await p.getAttribute('.pic [src^="img/"]', 'src') === `img/${PHOTOS[q.c][0][0]}.webp`, 'another country, from the first clue');
    U.assert(await U.until(async () => { s = await state(p); return s.g.ph === 'done'; }, 180, 100) && pts() === '-1,0,-2', 'when nobody buzzes, the answer comes by itself, without points: ' + pts()); await U.sleep(600);

    // 5: the last one, on the first clue, and the final scores
    await p.click('[data-a=next]'); q = await open(4); await p.keyboard.press('p'); await ph('buzz', 'Ravi buzzes'); await p.keyboard.press(String(q.a + 1)); await ph('done', 'the last round'); U.assert(pts() === '-1,3,-2', 'right on the first clue is 3 points: ' + pts());
    await p.click('[data-a=next]'); await p.waitForSelector('.win h1'); U.assert((await p.textContent('.win h1')) === 'Ravi wins!' && (await p.locator('.rank.full em').allTextContents()).join() === '3,-1,-2', 'the winner is announced, with everyone’s points');

    // Alone it's practice: no buzzing, just the countries
    await p.click('[data-a=change]'); for (const i of [2, 1]) await p.click(`[data-a=drop][data-i="${i}"]`); U.assert(await p.locator('.plist kbd').count() === 0 && !/buzz/i.test(await p.textContent('.how')), 'one player needs no key, and no rules about buzzing');
    await p.click('[data-a=start]'); q = await open(0); U.assert(await p.locator('.cards').count() === 0 && await p.locator('.pad button:not([disabled])').count() === 4, 'someone who plays alone picks right away');
    await p.keyboard.press(String(q.a + 1)); await ph('done', 'and that is that'); U.assert(pts() === '3', 'three points');
    U.assert(!sockets.length, 'one screen needs no connection: ' + sockets); U.noErrors(errs);
  }
};
