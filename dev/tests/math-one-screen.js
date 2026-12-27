// Math Battle on one screen: everyone has a key to buzz with, the first to buzz types the answer, and the app keeps the scores.
const U = require('./util');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-math-v1')));

// Six players in one window, without scrolling: the sum, everyone's buzzer, and all the keys as soon as someone buzzes. After a wrong answer the buzzers are where they were.
async function fits(browser, ctx, width, height, touch) {
  const errs = [], say = m => `${width}x${height}: ${m}`, p = await U.newPage(browser, { viewport: { width, height }, hasTouch: touch, isMobile: touch }, errs, say('page'));
  await p.goto(U.mathUrl(ctx)); await p.click('[data-a=mode][data-m=local]'); for (let k = 0; k < 4; k++) await p.click('[data-a=addp]');
  await p.fill('#ln3', 'Venkatanarasimhan'); await p.click('[data-a=start]'); await p.waitForSelector('.pad, .ply:not([disabled])', { state: 'attached' });
  U.assert(await U.until(async () => (await state(p)).g.ph === 'open', 60, 100), say('the first sum opens')); await U.sleep(600);
  const place = () => p.evaluate(() => [...document.querySelectorAll('.ply')].map(e => Math.round(e.getBoundingClientRect().top)).join());
  U.assert(await U.hidden(p, '.sum') + await U.hidden(p, '.ply') === 0, say('the sum and all six buzzers are in sight')); const was = await place();
  const at = await p.locator('.ply').nth(5).boundingBox(); await p.locator('.ply').nth(3).click(); U.assert((await state(p)).g.ph === 'buzz', say('a buzz'));
  if (touch){ await U.sleep(300); await p.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2); U.assert((await p.textContent('.pad .box')) === '?', say('someone who taps just too late doesn’t type into the answer')); }
  U.assert(await U.hidden(p, '.pad button') + await U.hidden(p, '.clk') === 0, say('every key and the clock are in sight, because there are only 3 seconds'));
  U.assert(await p.evaluate(() => { const [a, b] = ['.cover .burst>span', '.cover .big'].map(s => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); return r.getBoundingClientRect(); }); return a.right <= b.left || a.bottom <= b.top; }), say('a long name doesn’t run into the words next to it'));
  U.assert(await U.until(async () => (await state(p)).g.ph === 'open', 60, 100) && (await p.textContent('.verd')).startsWith('Out of time: Venkatanarasimhan'), say('nothing typed'));
  U.assert(await place() === was, say(`the buzzers stay where they were: ${was}, now ${await place()}`));
  const big = await p.addStyleTag({ content: '.sum{font-size:400px}' }); U.assert(await p.evaluate(() => { render(); const s = document.querySelector('.sum'); return s.scrollWidth <= s.clientWidth; }), say('the sum fits its card, also with larger text'));
  if (touch) {      // Go takes the number pad away while the finger is still down, so the click that follows lands on something else. Here that is always Skip
    await big.evaluate(e => { e.remove(); render(); }); const tap = async sel => { const b = await p.locator(sel).first().boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }, now = async () => (await state(p)).g;
    await U.sleep(600); await tap('.ply[data-b="0"]'); await p.waitForSelector('.pad .go'); await U.sleep(600); let g = await now(); await tap(`.pad [data-d="${g.qs[g.i].a === 7 ? 8 : 7}"]`);
    await p.addStyleTag({ content: '[data-a=skip]{position:fixed!important;inset:0;z-index:99}' }); await tap('.pad .go'); await U.sleep(300);
    g = await now(); U.assert(g.ph === 'open' && g.ans.length === 2, say(`a tap on Go doesn’t also skip the sum: ${g.ph}, ${g.ans.length}`));
    await p.touchscreen.tap(50, 50); U.assert(await U.until(async () => (await now()).ph === 'done', 20, 100), say('a tap that begins on Skip does'));
  }
  U.noErrors(errs); await p.context().close();
}

module.exports = {
  name: 'Math Battle on one screen: names and keys, buzzing, right, wrong and too slow, a reload, final, playing alone, and six players in a small window',
  async run(browser, ctx) {
    await Promise.all([this.game(browser, ctx), fits(browser, ctx, 1366, 625, false), fits(browser, ctx, 390, 664, true), fits(browser, ctx, 844, 390, true)]);
  },
  async game(browser, ctx) {
    const errs = [], sockets = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'screen'); p.on('websocket', w => sockets.push(w.url()));
    await p.goto(U.mathUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]');
    let s = await state(p); const pts = () => s.players.map(x => x.pts).join();
    U.assert(s.players.length === 2 && await p.isEnabled('[data-a=start]'), 'two players to begin with, and the game can start right away');
    for (let k = 0; k < 4; k++) await p.click('[data-a=addp]');
    U.assert(await p.locator('.plist li').count() === 6 && await p.locator('[data-a=addp]').count() === 0, 'up to six players');
    U.assert((await p.locator('.plist kbd').allTextContents()).join('') === 'QPZMGJ', 'everyone has their own key');
    for (const i of [5, 4, 3]) await p.click(`[data-a=drop][data-i="${i}"]`);
    await p.click('[data-a=drop][data-i="0"]'); await p.click('[data-a=addp]'); U.assert((await state(p)).players.map(x => x.name).join() === 'Player 2,Player 3,Player 1', 'a new player gets the first free number');
    await p.fill('#ln0', 'Asha <b>'); await p.fill('#ln1', 'Ravi'); await p.fill('#ln2', 'ravi'); await p.keyboard.press('Tab');
    s = await state(p); U.assert(s.players.map(x => x.name).join() === 'Asha <b>,Ravi,ravi 2', 'three different names: ' + s.players.map(x => x.name));
    await p.click('[data-a=set][data-k=n][data-v="5"]'); await p.click('[data-a=set][data-k=secs][data-v="10"]'); await p.click('[data-a=start]');

    const open = async i => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `sum ${i + 1} should open`); return s.g.qs[i]; };
    const ph = async (want, why) => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.ph === want; }, 60, 100), `${why}: ${s.g && s.g.ph}`); if (want === 'done') await U.sleep(600); };      // presses in the first half second of an answer don't count
    const card = i => p.locator(`.ply[data-b="${i}"]`);

    // 1: a key that was pressed too early, a wrong answer, then a right one from someone else
    let q = await open(0); await p.waitForSelector('.cards');
    await p.evaluate(() => { S.g.seen = Date.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true })); });
    U.assert((await state(p)).g.ph === 'open', 'a press in the first half second is left over from the sum before');
    U.assert((await p.textContent('.sum')).startsWith(q.t) && await p.isDisabled('.pad [data-d="1"]'), 'nobody can type before buzzing');
    await U.sleep(600); await p.keyboard.press('q'); await ph('buzz', 'the key buzzes');
    U.assert(!(await p.textContent('.game .panel')).includes(q.t) && (await p.textContent('.cover')).includes('Asha'), 'the sum is covered, and the screen says who buzzed');
    U.assert(await p.locator('.cover b').count() === 0 && await card(1).isDisabled() && await p.locator('[data-a=skip]').count() === 0, 'names are shown as text, and nobody else can buzz or skip');
    await p.keyboard.type(String(q.a + 1)); await p.keyboard.press('Enter'); await ph('open', 'after a wrong answer the others go on');
    U.assert(pts() === '-1,0,0' && await card(0).isDisabled() && (await p.textContent('.verd')).includes('sits this sum out'), 'wrong costs a point and sits out: ' + pts());
    await U.sleep(600); await p.keyboard.press('q'); U.assert((await state(p)).g.ph === 'open', 'no second try');
    await card(1).click(); await ph('buzz', 'a tap on the name buzzes too');
    await U.sleep(300); for (const d of String(q.a)) await p.click(`.pad [data-d="${d}"]`); await p.click('.pad [data-d=go]'); await ph('done', 'a right answer ends the sum');
    U.assert(pts() === '-1,1,0' && (await p.textContent('.why')).includes(String(q.a)) && await p.locator('.ply.won').count() === 1, 'right scores, and the answer is worked out: ' + pts());

    // 2: what has been typed when the time runs out counts
    await p.keyboard.press('ArrowRight'); q = await open(1); await U.sleep(600);
    await p.keyboard.press('z'); await ph('buzz', 'the third player buzzes'); await p.keyboard.type(String(q.a)); await ph('done', 'without pressing Go');
    U.assert(pts() === '-1,1,1', 'the typed answer counts: ' + pts());

    // 3: everyone gets it wrong, one of them by typing nothing
    await p.keyboard.press('ArrowRight'); q = await open(2);
    for (const [k, wrong] of [['p', q.a + 1], ['z', q.a + 2], ['q', null]]) {
      await U.sleep(600); await p.keyboard.press(k); await ph('buzz', k + ' buzzes'); if (wrong != null) { await p.keyboard.type(String(wrong)); await p.keyboard.press('Enter'); }
      await U.until(async () => { s = await state(p); return s.g.ph !== 'buzz'; }, 60, 100);
    }
    await ph('done', 'nobody is left'); U.assert(pts() === '-2,0,0' && s.g.win === null, 'everyone loses a point: ' + pts());

    // 4: a pause brings another sum, because people have seen this one. So does a reload, which goes back to the welcome screen first
    await p.keyboard.press('ArrowRight'); let old = await open(3); await p.keyboard.press('Space'); await ph('ready', 'Space pauses');
    const paused = await p.textContent('.game'); U.assert(s.g.hold && ![old, s.g.qs[3]].some(x => paused.includes(x.t)) && (await p.textContent('.sum')) === 'Sum 4 is next', 'without giving away the next sum'); await U.sleep(3500); U.assert((await state(p)).g.ph === 'ready', 'and nothing moves');
    await p.keyboard.press('Space'); q = await open(3); U.assert(q.t !== old.t, 'another sum took its place');
    old = q; await p.click('.brand'); await p.click('#modal [data-a=leave]'); await p.click('[data-a=resume]'); q = await open(3); U.assert(q.t !== old.t, 'and also after leaving for the welcome screen'); await p.reload(); await p.waitForSelector('.home');
    U.assert((await p.textContent('[data-a=resume]')).includes('local game'), 'the welcome screen offers to go on'); await p.click('[data-a=resume]');
    U.assert((await open(3)).t !== q.t && pts() === '-2,0,0', 'with another sum and the same scores');
    await p.click('[data-a=skip]'); await ph('done', 'a sum can be skipped'); U.assert(pts() === '-2,0,0', 'without points');

    // 5: the last one, and the final scores
    await p.click('[data-a=next]'); q = await open(4); await U.sleep(600); await p.keyboard.press('p'); await ph('buzz', 'Ravi buzzes'); await p.keyboard.type(String(q.a)); await p.keyboard.press('Enter'); await ph('done', 'the last sum');
    await p.click('[data-a=next]'); await p.waitForSelector('.win h1'); U.assert((await p.textContent('.win h1')) === 'Ravi wins!', 'the winner is announced');
    U.assert((await p.locator('.rank.full em').allTextContents()).join() === '1,0,-2', 'with everyone’s points');

    // Alone it's practice: no buzzing, just the number pad
    await p.click('[data-a=change]'); await p.click('[data-a=drop][data-i="2"]'); await p.click('[data-a=drop][data-i="1"]'); U.assert(await p.locator('.plist kbd').count() === 0 && !/buzz|lose/i.test(await p.textContent('.how')), 'one player needs no key, and no rules about buzzing');
    await p.click('[data-a=start]'); q = await open(0); U.assert(await p.locator('.cards').count() === 0 && await p.isEnabled('.pad [data-d="1"]'), 'someone who plays alone types right away');
    await p.keyboard.type(String(q.a)); await p.keyboard.press('Enter'); await ph('done', 'and that is that'); U.assert(pts() === '1', 'one point');
    await p.click('#b-hold'); await p.click('.held [data-a=end]'); await p.click('[data-a=ok]'); U.assert((await p.textContent('.win h1')) === '1 of 5 right', 'the score of a player on their own');
    U.assert(!sockets.length, 'one screen needs no connection: ' + sockets);

    // From one screen to own devices: the typed names have no device to answer on, but they are back when it's one screen again
    await p.click('.brand'); await p.click('.mode.on [data-a=mode][data-m=online]'); U.assert((await state(p)).players.length === 0, 'an online game starts without them');
    await p.click('.modeb [data-a=home]'); await p.click('[data-a=mode][data-m=local]'); U.assert((await state(p)).players.map(x => x.name).join() === 'Asha <b>', 'and one screen still has them');

    // Hours later it's a new game night
    await p.click('[data-a=start]'); await open(0); await p.evaluate(() => { const k = 'who-what-math-v1', d = JSON.parse(localStorage.getItem(k)); d.saved -= 3 * 3600e3; localStorage.setItem(k, JSON.stringify(d)); Storage.prototype.setItem = () => {}; });
    await p.reload(); await p.waitForSelector('.home'); U.assert(!await p.isVisible('[data-a=resume]'), 'there is nothing to go on with');
    U.noErrors(errs);
  }
};
