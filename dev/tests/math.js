// Math Battle: the sums themselves, then a whole game with someone at the game screen ("host" here) who also plays, and two players on their own screens.
const { devices } = require('playwright');
const U = require('./util');
const SUMS = require('../../site/math/questions');
const js = s => Number(new Function('return ' + s.replace(/(\d+|\([^)]*\))²/g, '($1**2)').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-'))());
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-math-v1')));
const type = async (p, n) => { for (const d of String(n)) await p.click(`.pad [data-d="${d}"]`); await p.click('.pad [data-d=go]'); };

module.exports = {
  name: 'Math Battle: right sums, join by code, fastest right answer wins, wrong answers, time up, reloads, final',
  async run(browser, ctx) {
    for (const level of ['easy', 'tricky']) for (const s of SUMS.make(300, level)) {      // checked against JavaScript's own arithmetic
      U.assert(js(s.t) === s.a && Number.isInteger(s.a) && s.a >= 0, `${s.t} is not ${s.a}`);
      for (const x of s.steps) U.assert(js(x.t) === s.a, `${s.t}: the step ${x.t} changes the answer`);
      U.assert(s.steps.length > 1 && s.steps[s.steps.length - 1].t === String(s.a), `${s.t}: the steps should end at the answer`);
    }
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.mathUrl(ctx)); await host.click('.mode.on [data-a=mode]');
    U.assert(await host.isDisabled('text=Start the game'), 'a game needs at least one player');
    const room = (await state(host)).room; U.assert(/^M[A-Z]{3}$/.test(room), 'Math Battle codes start with M: ' + room);

    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone'), laptop = await U.newPage(browser, { viewport: { width: 1280, height: 720 } }, errs, 'laptop');
    const join = async (p, name) => { await p.waitForSelector('#pname'); await p.fill('#pname', name); await p.click('#namef [type=submit]'); U.assert(await U.until(async () => (await p.textContent('#stage')).includes('Waiting for the game to start')), name + ' gets in'); };
    await phone.goto(U.homeUrl(ctx)); await phone.fill('#room', room); await phone.click('#join button'); await join(phone, 'Asha <b>');
    await laptop.goto(U.hostUrl(ctx)); await laptop.click('.mode.on [data-a=joinin]'); await laptop.fill('.mode.on .mjoin input', room); await laptop.keyboard.press('Enter'); await join(laptop, 'Ravi');   // from Trivia Night's own join box
    await host.fill('#myname', 'ravi'); await host.click('#mename button');
    let s = await state(host);
    U.assert(s.players.map(p => p.name).join() === 'Asha <b>,Ravi,ravi 2' && s.players[2].me, 'three players with different names: ' + s.players.map(p => p.name));
    await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=set][data-k=secs][data-v="10"]');

    const inView = sel => host.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, sel);
    U.assert(await inView('[data-a=start]'), 'Start is in sight on a laptop'); await host.click('text=Start the game');
    await phone.waitForSelector('#cnt'); U.assert(await phone.locator('.verd').count() === 0 && await host.locator('.verd').count() === 0, 'no verdict before the first sum');
    const open = async i => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `sum ${i + 1} should open`); for (const p of [phone, laptop]) await p.waitForSelector('.pad button:not([disabled])'); return s.g.qs[i]; };
    const done = async () => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.ph === 'done'; }, 60, 100), 'the sum should end'); await U.sleep(600); return s; };      // presses in the first half second of an answer don't count
    const pts = () => s.players.map(p => p.pts).join();

    // 1: a wrong answer sits out, then a right one wins
    let q = await open(0);
    U.assert((await phone.textContent('.sum')).startsWith(q.t) && (await laptop.textContent('.sum')).startsWith(q.t), 'everyone sees the same sum');
    U.assert(await inView('.pad .go') && await inView('.sum'), 'a host who plays sees the sum and the whole number pad');
    const key = await phone.locator('.pad [data-d="2"]').boundingBox();       // one press each: a click that comes by itself, as from some aids for people who can't tap, and a finger that stays on the key
    await phone.evaluate(() => document.querySelector('.pad [data-d="1"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
    await phone.mouse.move(key.x + 9, key.y + 9); await phone.mouse.down(); await U.sleep(900); await phone.mouse.up(); await U.sleep(50);
    U.assert((await phone.textContent('.pad .box')) === '12', 'every press counts once: ' + await phone.textContent('.pad .box')); for (const k of [1, 2]) await phone.click('.pad [data-d=del]');
    await type(phone, q.a + 1); await phone.waitForSelector('.verd.no'); U.assert(await phone.locator('.pad').count() === 0, 'one try per sum');
    for (const d of String(q.a)) await laptop.keyboard.press(d); await laptop.keyboard.press('Enter');
    await done(); U.assert(pts() === '0,1,0', 'the right answer scores: ' + pts());
    await laptop.waitForSelector('.verd.ok'); U.assert((await phone.textContent('.why')).includes(String(q.a)), 'players see the answer worked out');
    U.assert(await host.locator('.said span b').count() === 0 && (await phone.textContent('.phd b')) === 'Asha <b>', 'names are shown as text');

    // 2: the phone answers first but its message arrives late, after the laptop's: the phone still wins
    await host.click('[data-a=next]'); q = await open(1);
    await host.evaluate(() => { const t = setInterval(() => { if (S.g.due) { S.g.due += 3000; clearInterval(t); } }, 5); });      // on a slow computer it may be very late
    await phone.evaluate(() => {      // the phone's answer waits until it has heard of the laptop's
      const send = WebSocket.prototype.send, late = []; WebSocket.prototype.send = function (d) { if (d === 'ping') return send.call(this, d); late.push([this, d]); };
      const t = setInterval(() => { if (!V.st.q.ans.length) return; clearInterval(t); WebSocket.prototype.send = send; late.forEach(([ws, d]) => send.call(ws, d)); }, 20);
    });
    await type(phone, q.a); await U.sleep(150); await type(laptop, q.a);
    await done(); U.assert(s.g.ans[0].pid === s.players[1].pid && s.g.ans.length === 2, 'the laptop’s answer arrived first');
    U.assert(pts() === '1,1,0', 'the player who answered sooner wins, not the faster connection: ' + pts());
    await phone.reload(); await phone.waitForSelector('.phd .ps'); U.assert((await phone.textContent('.phd')).includes('Asha'), 'a reload keeps the seat');

    // 3: the host plays too, and answers from a device without a seat don't count
    await host.keyboard.press('ArrowRight'); q = await open(2);
    if (!ctx.broker) {
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'ans', dev: 'x', team: 0, k: s.g.id + ':' + s.g.n, a: q.a, ms: 1, id: 'x' } })); await U.sleep(300); ws.close(1000);
      U.assert((await state(host)).g.ans.length === 0, 'an answer from a device with no seat is ignored');
    }
    await host.keyboard.type(String(q.a)); await host.keyboard.press('Enter'); await done(); U.assert(pts() === '1,1,1', 'the host can play too: ' + pts());

    // 4: reloading the host pauses the game and swaps the sum, then time runs out
    await host.click('[data-a=next]'); q = await open(3); await host.reload(); await host.waitForSelector('[data-a=resume]');
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'ready' && s.g.hold; }, 20, 100) && s.g.qs[3].t !== q.t && pts() === '1,1,1', 'a reload pauses and keeps the scores');
    await phone.waitForSelector('text=The game is paused'); await host.click('[data-a=resume]'); await open(3);
    // Every message the laptop gets from here, to check that the answer isn't sent early
    const seen = await laptop.evaluate(() => new Promise(ok => { const o = JSON.parse, got = []; JSON.parse = (...a) => { const m = o(...a), q = (m && (m.q || (m.m && m.m.q))) || null; if (q) got.push(q); if (q && q.ph === 'done') { JSON.parse = o; ok(got); } return m; }; setTimeout(() => ok(got), 14000); }));
    U.assert(seen.length && seen.every(x => x.ph === 'done' ? 'a' in x && x.win === -1 : !('a' in x) && !('steps' in x)), 'the answer is only sent once time is up, and nobody wins');
    await done(); U.assert(pts() === '1,1,1', 'no points when time runs out');

    // 5: the next sum comes by itself. Then the final scores, a tie-break-free ranking, and another game
    q = await open(4); await U.sleep(2500); await laptop.evaluate(a => PH.r.pub('in', { t: 'ans', dev: PH.dev, k: IN.k, a, ms: 0 }), q.a); await done(); U.assert(pts() === '1,2,1', 'scores add up: ' + pts());
    U.assert(s.g.ans[0].ms >= 1000, 'a player who makes up their time gains at most 1.5 seconds: ' + s.g.ans[0].ms);
    await host.click('[data-a=next]'); await host.waitForSelector('text=Play again');
    U.assert((await host.textContent('.win h1')) === 'Ravi wins!' && (await laptop.waitForSelector('.win h1').then(h => h.textContent())) === 'You win!', 'the winner is announced');
    U.assert((await phone.locator('.rank.full li > b').allTextContents()).join() === '1,2,2', 'equal scores share a place');
    for (const p of [host, phone, laptop]) { const [sw, w] = await p.evaluate(() => { const s = document.querySelector('#stage'); return [s.scrollWidth, s.clientWidth]; }); U.assert(sw <= w, `no sideways scroll at ${w}px`); }
    await host.click('[data-a=again]'); await open(0); U.assert(pts() === '0,0,0', 'another game starts from zero');
    await host.click('#b-hold'); await host.click('.held [data-a=end]'); await host.click('[data-a=ok]'); await host.click('text=Change players'); await host.click('[data-a=drop][data-i="0"]');
    await phone.waitForSelector('#pname'); U.assert((await state(host)).players.length === 2, 'a removed player is asked for a name again');
    U.noErrors(errs);
  }
};
