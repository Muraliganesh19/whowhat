// Fact or Fake on one screen: everyone picks with two keys or buttons of their own, once and in secret, and everyone who is right scores.
const { devices } = require('playwright');
const U = require('./util');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-fact-v1')));
// The next game starts with the statement that takes the most room, or the simple one that does.
const longest = (q, simple) => q.evaluate(simple => { const make = FACTS.make, len = x => (x.t + x.why).length; FACTS.make = (...a) => { FACTS.make = make; return [FACTS.ALL.filter(x => !simple || x.pts === 1).sort((x, y) => len(y) - len(x))[0], ...make(...a).slice(1)]; }; }, simple);
// A quick row of n clicks at the middle of sel, 170 ms apart by the page's clock, on whatever is there by then
const clicks = (q, sel, n) => q.evaluate(([sel, n]) => {
  const r = document.querySelector(sel).getBoundingClientRect(), at = { bubbles: true, cancelable: true, detail: 1, pointerId: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, now = Date.now, t0 = now(); let i = 0; Date.now = () => t0 + i * 170;
  for (; i < n; i++) { const b = document.elementFromPoint(at.clientX, at.clientY); for (const type of ['pointerdown', 'pointerup', 'click']) b.dispatchEvent(new (type === 'click' ? MouseEvent : PointerEvent)(type, at)); }
  Date.now = now;
}, [sel, n]);

module.exports = {
  name: 'Fact or Fake on one screen: names and keys, picking in secret, one try, no pick, a pause, a reload, final, playing alone, one phone for four and for six',
  async run(browser, ctx) {
    const errs = [], sockets = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 625 } }, errs, 'screen'); p.on('websocket', w => sockets.push(w.url()));
    await p.goto(U.factUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]');
    let s = await state(p); const pts = () => s.players.map(x => x.pts).join();
    U.assert(s.players.length === 2 && await p.isEnabled('[data-a=start]'), 'two players to begin with, and the game can start right away');
    for (let k = 0; k < 4; k++) await p.click('[data-a=addp]');
    U.assert(await p.locator('.plist li').count() === 6 && await p.locator('[data-a=addp]').count() === 0, 'up to six players');
    U.assert((await p.locator('.plist kbd').allTextContents()).join('') === 'QWOPZXNMTYVB' && (await p.locator('.plist li:first-child .keys2').textContent()) === 'QFactWFake', 'everyone has two keys of their own');
    await p.fill('#ln0', 'Asha <b>'); await p.fill('#ln1', 'Ravi'); await p.fill('#ln2', 'ravi'); await p.keyboard.press('Tab');
    await p.locator('[data-a=set][data-k=n][data-v="5"]').press('Enter');
    U.assert(await p.evaluate(() => { const b = document.activeElement; return b.dataset.v === '5' && b.getAttribute('aria-pressed') === 'true'; }), 'whoever uses Tab and Enter keeps their place'); await p.click('[data-a=set][data-k=secs][data-v="10"]'); await longest(p, true); await p.click('[data-a=start]');

    const open = async i => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `question ${i + 1} should open`); await U.sleep(600); return s.g.qs[i]; };       // the first half second doesn't count
    const ph = async (want, why) => { U.assert(await U.until(async () => { s = await state(p); return s.g && s.g.ph === want; }, 60, 100), `${why}: ${s.g && s.g.ph}`); if (want === 'done') await U.sleep(600); };       // nor does the first half second of an answer
    const card = i => p.locator('.ply').nth(i), key = (i, a) => ['QW', 'OP', 'ZX', 'NM', 'TY', 'VB'][i][a ? 0 : 1].toLowerCase(), says = async () => (await p.locator('.ply small').allTextContents()).join();
    const inSight = async (q, sel) => await U.hidden(q, sel) === 0;

    // 1: six players, in the browser window of a small laptop. A press that's too early, a key, a tap, a second try, and a wrong one
    let q = await open(0);
    U.assert(await p.textContent('.claim') === q.t && await p.locator('.ply').count() === 6 && await inSight(p, '.claim, .ply button') && await p.locator('.pad').count() === 0, 'the claim and everyone’s own buttons are in sight on a small laptop');
    await p.evaluate(() => { S.g.at = Date.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true })); });
    U.assert((await state(p)).g.ans.length === 0, 'a press in the first half second is left over from the question before'); await U.sleep(600);
    await p.keyboard.press(key(0, q.a)); await card(0).locator('small').waitFor();
    U.assert((await card(0).textContent()) === 'Asha <b>0✓' && await card(0).locator('button').count() === 0 && await p.locator('.ply.in').count() === 1, 'the card shows that a player has picked, but not what');
    await p.keyboard.press(key(0, 1 - q.a)); await card(1).locator(`[data-v="${q.a ? 1 : 0}"]`).click(); await U.sleep(100); s = await state(p);
    U.assert(s.g.ans.length === 2 && s.g.ph === 'open' && await p.locator('.ply.in').count() === 2 && await p.locator('.ply.won, .ply.out').count() === 0, 'one try each, and nobody sees who is right');
    for (const i of [2, 3, 4, 5]) await p.keyboard.press(key(i, i % 2 ? q.a : 1 - q.a)); await ph('done', 'the question ends when everyone has picked');
    U.assert(pts() === '1,0,0,1,0,1' && await says() === '+1,Wrong,Wrong,+1,Wrong,+1', `everyone who is right scores: ${pts()}, ${await says()}`);
    U.assert((await p.textContent('.why')).startsWith(q.why) && (await p.textContent('.grp')) === '3 of 6 got it right.' && await p.locator('.votes').count() === 0 && await inSight(p, '.claim, .why, .ply, #nxt'), 'the answer and why, with everyone’s scores under them, all in sight');
    U.assert(/^Next question in [678]$/.test(await p.textContent('#nxt')), 'and time to read it: ' + await p.textContent('#nxt'));

    // 2: three players from here on. Skipping ends the question for those who haven't picked
    await p.click('#b-hold'); await p.click('.held [data-a=end]'); await p.click('[data-a=ok]'); await p.click('[data-a=change]'); await p.dblclick('[data-a=drop][data-i="3"]'); U.assert((await state(p)).players.length === 5, 'a double click on × removes one player, not two'); for (const i of [4, 3]) await p.click(`[data-a=drop][data-i="${i}"]`);
    s = await state(p); U.assert(s.players.map(x => x.name).join() === 'Asha <b>,Ravi,ravi 2', 'three different names: ' + s.players.map(x => x.name));
    await p.click('[data-a=start]'); q = await open(0); U.assert(pts() === '0,0,0', 'a new game starts from zero');
    const b = await card(1).locator('[data-v="0"]').boundingBox(); await p.mouse.move(b.x + 9, b.y + 9); await p.mouse.down(); await p.mouse.move(b.x + 9, b.y - 90); await p.mouse.up(); await U.sleep(100); U.assert((await state(p)).g.ans.length === 0, 'a button that the mouse slides off isn’t pressed');
    await p.keyboard.press(key(2, q.a)); await p.click('[data-a=skip]'); await ph('done', 'a question can be skipped'); U.assert(pts() === '0,0,1' && await says() === 'No pick,No pick,+1', `without a pick there is no point: ${await says()}`);

    // 3: time runs out
    await p.keyboard.press('ArrowRight'); q = await open(1); const t0 = s.g.at; await p.keyboard.press(key(1, q.a)); await U.until(async () => { s = await state(p); return s.g.ph === 'done'; }, 130, 100);
    U.assert(s.g.ph === 'done' && s.g.at - t0 >= 10000 && pts() === '0,1,1' && (await p.textContent('.grp')) === 'Ravi got it right.', `time runs out after 10 seconds: ${s.g.at - t0} ms, ${pts()}`);
    await p.evaluate(() => { shut = Date.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); }); s = await state(p); U.assert(s.g.i === 1 && s.g.ph === 'done', 'a press that was meant to end the question doesn’t skip the answer');

    // 4: a hard one. The rest of a quick row of clicks on Skip the wait doesn't end it. A pause brings another statement, because people have read this one. So does a reload, which goes back to the welcome screen first
    await U.sleep(600); await clicks(p, '[data-a=next]', 5); let old = await open(2); U.assert(old.pts === 2 && (await p.textContent('.tag.pro')) === '★ 2 points', 'a hard one'); await p.keyboard.press('Space'); await ph('ready', 'Space pauses');
    const paused = await p.textContent('.game'); U.assert(s.g.hold && ![old, s.g.qs[2]].some(x => paused.includes(x.t)) && (await p.textContent('.sum')) === 'Question 3 is next', 'without giving away the next one');
    await p.keyboard.press('Space'); q = await open(2); U.assert(q.t !== old.t && q.pts === 2, 'another hard one took its place'); await p.reload(); await p.waitForSelector('.home');
    U.assert((await p.textContent('[data-a=resume]')).includes('local game'), 'the welcome screen offers to go on'); await p.click('[data-a=resume]');
    old = q; q = await open(2); U.assert(q.t !== old.t && q.pts === 2 && pts() === '0,1,1', 'with another statement and the same scores');
    for (const i of [0, 1, 2]) await p.keyboard.press(key(i, i ? 1 - q.a : q.a)); await ph('done', 'everyone has picked'); U.assert(pts() === '2,1,1' && await says() === '+2,Wrong,Wrong', 'a hard one scores 2: ' + pts());

    // 5: the last two, and the final scores. The answer has been up for a while, so after a pause it can be skipped right away
    await p.keyboard.press('ArrowRight'); q = await open(3); for (const i of [0, 1, 2]) await p.keyboard.press(key(i, 1 - q.a)); await ph('done', 'everyone is wrong'); U.assert(pts() === '2,1,1' && (await p.textContent('.grp')) === 'Everybody was fooled!', 'which costs nothing: ' + pts());
    for (const k of ['Space', 'Space', 'ArrowRight']) await p.keyboard.press(k); q = await open(4); for (const i of [0, 1, 2]) await p.keyboard.press(key(i, i === 1 ? q.a : 1 - q.a)); await ph('done', 'the last one');
    await clicks(p, '[data-a=next]', 5); await p.waitForSelector('.win h1'); await U.sleep(200); U.assert((await p.textContent('.win h1')) === 'Ravi wins!' && (await p.locator('.rank.full li').allTextContents()).join() === '1Ravi2 right3,2Asha <b>1 right2,3ravi 21 right1', 'the final scores: ' + (await p.locator('.rank.full li').allTextContents()).join());

    // Alone: two big buttons and the arrow keys. The final screen counts right answers, not points
    await p.click('[data-a=change]'); await p.click('[data-a=drop][data-i="2"]'); await p.click('[data-a=drop][data-i="1"]'); U.assert(await p.locator('.plist kbd').count() === 0, 'one player needs no keys of their own');
    await p.click('[data-a=set][data-k=level][data-v=hard]'); await p.click('[data-a=start]'); q = await open(0); U.assert(await p.locator('.cards').count() === 0 && await p.locator('.pad button').count() === 2, 'someone who plays alone has two big buttons');
    await p.keyboard.press(q.a ? 'ArrowLeft' : 'ArrowRight'); await ph('done', 'and an arrow key picks'); U.assert(pts() === '2' && (await p.textContent('.verd')) === 'You got it! +2 points' && await p.locator('.grp, .votes').count() === 0, 'they hear how they did: ' + pts());
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await open(1); U.assert(s.g.ans.length === 0, 'pressing the arrow key twice skips the wait, and doesn’t pick Fake as well');
    await p.click('#b-hold'); await p.click('.held [data-a=end]'); await p.click('[data-a=ok]'); U.assert((await p.textContent('.win h1')) === '1 of 5 right', 'one right answer, for 2 points: ' + await p.textContent('.win h1'));
    U.assert(!sockets.length, 'one screen needs no connection: ' + sockets);

    // One phone for four players: everyone's buttons are under the claim, and all of them are in sight
    const m = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'one phone'); await m.goto(U.factUrl(ctx)); await m.click('.mode.lo [data-a=mode][data-m=local]'); await m.click('[data-a=addp]'); await m.click('[data-a=addp]');
    await longest(m); await m.click('[data-a=start]'); await m.waitForSelector('.ply button'); const at = sel => m.evaluate(x => document.querySelector(x).getBoundingClientRect().top, sel);
    U.assert(await m.locator('.ply button').count() === 8 && await inSight(m, '.claim, .ply button') && await at('.claim') < await at('.ply'), 'the claim comes first, then eight buttons that need no scrolling');
    U.assert(await m.locator('kbd:visible').count() === 0 && await m.evaluate(() => { const x = document.querySelector('#stage'); return x.scrollWidth <= x.clientWidth; }), 'without keys, and nothing sticks out sideways');
    const upright = m.viewportSize(); await m.setViewportSize({ width: 750, height: 342 }); U.assert(await inSight(m, '.claim, .ply button'), 'nor when the phone lies sideways'); await m.setViewportSize(upright);
    const cdp = await m.context().newCDPSession(m), touch = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
    const mid = i => m.evaluate(k => { const r = document.querySelectorAll('.ply')[k].querySelector('button').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i), picked = async () => (await state(m)).g.ans.length;
    await U.sleep(600); const [x, y] = await mid(0); await touch('touchStart', [x, y]); for (let k = 1; k < 8; k++) await touch('touchMove', [x, y - k * 12]); await touch('touchEnd'); await U.sleep(200);
    U.assert(await picked() === 0, 'a finger that slides off a button, or scrolls, picks nothing'); await m.evaluate(() => { document.querySelector('#stage').scrollTop = 0; }); await U.sleep(200);
    for (const i of [0, 1, 2, 3]) { await touch('touchStart', await mid(i)); await touch('touchEnd'); await U.until(async () => await picked() === i + 1, 20, 50); }
    await U.sleep(300); s = await state(m); U.assert(s.g.ans.length === 4 && s.g.ph === 'done' && s.g.i === 0 && !s.g.hold, 'four taps are four picks, and the last one presses nothing else');

    // Six players on it: everything they need is still in sight, also on a smaller phone. Six fingers that are down at once, each moving a little, are six picks
    await m.click('#b-hold'); await m.click('.held [data-a=end]'); await m.click('[data-a=ok]'); await m.click('[data-a=change]'); await m.click('[data-a=addp]'); await m.click('[data-a=addp]'); await longest(m); await m.click('[data-a=start]'); await m.waitForSelector('.ply button');
    const fits = async sel => { const out = []; for (const size of [{ width: 360, height: 640 }, upright]) { await m.setViewportSize(size); if (!await inSight(m, sel)) out.push(size.width + 'x' + size.height); } return out.join(); };
    U.assert(await m.locator('.ply button').count() === 12, 'twelve buttons'); let bad = await fits('.claim, .ply button'); U.assert(!bad, 'the claim and twelve buttons need no scrolling, but do at ' + bad); await U.sleep(600);
    const six = await Promise.all([0, 1, 2, 3, 4, 5].map(mid)), each = async (type, dx) => { for (const [i, [x, y]] of six.entries()) await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: x + dx, y, id: i + 1 }] }); };
    await each('touchStart', 0); await each('touchMove', 1); await each('touchEnd', 1); U.assert(await U.until(async () => await picked() === 6, 20, 50), `six fingers are six picks, not ${await picked()}`);
    await m.waitForSelector('.why'); bad = await fits('.why, .ply small'); U.assert(!bad, 'why, and how everyone did, need no scrolling either, but do at ' + bad);

    // So it is with every long statement, for six and for four, on phones of different heights
    await m.evaluate(() => { openQ = nextQ = closeQ = () => {}; });
    for (const n of [6, 4]) for (const [width, height] of [[360, 640], [360, 661], [375, 667], [390, 664]]) {
      await m.setViewportSize({ width, height }); const low = await m.evaluate(n => {
        S.players.length = n; const g = S.g, out = [], long = len => [...FACTS.ALL].sort((x, y) => len(y) - len(x)).slice(0, 60);
        for (const [ph, L] of [['open', long(q => q.t.length)], ['done', long(q => (q.t + q.why).length)]]) for (const q of L) {
          g.qs[g.i] = q; Object.assign(g, { ph, n: g.n + 1, at: Date.now(), ans: ph === 'open' ? [] : S.players.map((p, i) => ({ pid: p.pid, ms: 2000, ok: i % 2 === 0 })) }); render();
          if ([...document.querySelectorAll('.ply')].some(e => e.getBoundingClientRect().bottom > innerHeight)) out.push(q.t);
        }
        return out;
      }, n);
      U.assert(!low.length, `${n} players see all their cards on a phone of ${width}x${height}, but not under: ${low.slice(0, 3).join(' ')}`);
    }
    U.noErrors(errs);
  }
};
