// Fact or Fake: the statements and how a game picks them, then a whole game with someone at the game screen ("host" here) who also plays, and two players on their own screens.
const { devices } = require('playwright');
const U = require('./util');
const FACTS = require('../../site/fact/questions');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-fact-v1')));
const pick = (p, a) => p.click(`.pad [data-d="${a}"]`);
const texts = L => L.map(q => q.t);

function checkStatements() {
  const { ALL, HARD, EASY } = FACTS;
  U.assert(HARD.join() === 'Scientist,Expert,Critic,Historian,Explorer' && new Set(texts(ALL)).size === ALL.length && ALL.length > 400, 'over 400 different statements, and five characters for the hard ones');
  for (const q of ALL) U.assert(q.t.length <= 95 && q.why.length <= 105 && [q.t, q.why].every(x => /^\S.*[.!?]”?$/.test(x) && !/[—–'"]/.test(x)) && (q.a === 0 || q.a === 1), `"${q.t}" is too long, or its text looks wrong`);
  for (const who of [...EASY, ...HARD]) { const L = ALL.filter(q => q.who === who), f = L.filter(q => q.a).length; U.assert(who.length <= 20 && f >= 4 && L.length - f >= 4 && L.every(q => q.pts === (HARD.includes(who) ? 2 : 1)), `${who} needs at least 4 facts and 4 fakes`); }
}
function checkPicking() {
  const hard = L => L.filter(q => q.pts > 1).length, facts = L => L.filter(q => q.a).length, most = L => Math.max(...L.map(q => L.filter(x => x.who === q.who).length));
  for (const [level, share] of [['easy', 0], ['mix', .3], ['hard', 1]]) for (const n of [5, 10, 15]) for (let k = 0; k < 60; k++) {
    const g = FACTS.make(n, level);
    U.assert(g.length === n && new Set(texts(g)).size === n, `${level}, ${n}: no statement comes twice`);
    U.assert(hard(g) === Math.round(n * share) && (level === 'easy' || g[n - 1].pts === 2), `${level}, ${n}: ${hard(g)} hard ones, and the last one is hard`);
    U.assert(facts(g) >= n * .2 && facts(g) <= n * .8, `${level}, ${n}: a game needs both facts and fakes, not ${facts(g)} facts`);
    U.assert(most(g) <= Math.ceil(n / FACTS[level === 'hard' ? 'HARD' : 'EASY'].length), `${level}, ${n}: ${most(g)} from one topic`);
    const x = FACTS.swap(g[n - 1], g); U.assert(!texts(g).includes(x.t) && x.pts === g[n - 1].pts, 'a swapped statement is a new one, and just as hard');
  }
  const seen = []; for (let k = 0; k < 10; k++) { const g = texts(FACTS.make(10, 'mix', seen)); U.assert(!g.some(t => seen.includes(t)), 'nothing comes back while there are new ones'); seen.push(...g); }
  // Once this device has had them all, the ones from longest ago come back, but not the same games again
  const all = texts(FACTS.ALL), again = Array.from({ length: 20 }, () => FACTS.make(10, 'easy', all)), kinds = [0, 1].map(a => texts(FACTS.ALL.filter(q => q.pts === 1 && q.a === a)));
  for (const q of again.flat()) U.assert(kinds[q.a].indexOf(q.t) < kinds[q.a].length / 2 + 10, 'after that, one from longer ago comes back');
  U.assert(new Set(texts(again.flat())).size > 60, 'and never just the same games as before');
}

module.exports = {
  name: 'Fact or Fake: sound statements, join by code, one try, nothing given away early, 1 and 2 points, time up, reloads, final',
  async run(browser, ctx) {
    checkStatements(); checkPicking();
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.factUrl(ctx)); await host.click('.mode.on [data-a=mode]');
    U.assert(await host.isDisabled('text=Start the game'), 'a game needs at least one player');
    const room = (await state(host)).room; U.assert(/^F[A-Z]{3}$/.test(room), 'Fact or Fake codes start with F: ' + room);

    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone'), laptop = await U.newPage(browser, { viewport: { width: 1280, height: 720 } }, errs, 'laptop');
    // Keep every question message the laptop gets, to check at the end that none gave anything away early
    await laptop.addInitScript(() => { const o = JSON.parse; window.got = []; JSON.parse = (...a) => { const m = o(...a), q = m && (m.q || (m.m && m.m.q)); if (q) window.got.push(o(JSON.stringify(q))); return m; }; });
    const join = async (p, name) => { await p.waitForSelector('#pname'); await p.fill('#pname', name); await p.click('#namef [type=submit]'); U.assert(await U.until(async () => (await p.textContent('#stage')).includes('Waiting for the game to start')), name + ' gets in'); };
    await phone.goto(U.homeUrl(ctx)); await phone.fill('#room', room); await phone.click('#join button'); await join(phone, 'Asha <b>');
    await laptop.goto(U.factUrl(ctx, room)); await join(laptop, 'Ravi');
    await host.fill('#myname', 'Maya'); await host.click('#mename button');
    await host.click('[data-a=set][data-k=level][data-v=hard]'); U.assert((await host.textContent('#stage')).includes(`only the ${FACTS.HARD.slice(0, -1).join(', the ')} and the ${FACTS.HARD.at(-1)}.`), 'the hard level says who is in it');
    await host.click('[data-a=set][data-k=level][data-v=mix]'); await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=set][data-k=secs][data-v="10"]');

    let s; const inView = (p, sel) => p.evaluate(x => { const r = document.querySelector(x).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, sel), narrow = p => p.evaluate(() => { const x = document.querySelector('#stage'); return x.scrollWidth <= x.clientWidth; });
    const open = async (i, on = [phone, laptop]) => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `question ${i + 1} should open`); for (const p of on) await p.waitForFunction(t => document.querySelector('.claim') && document.querySelector('.claim').textContent === t && document.querySelector('.pad'), s.g.qs[i].t); await U.sleep(600); return s.g.qs[i]; };       // the first half second doesn't count
    const votes = async p => Object.fromEntries(await p.evaluate(() => [...document.querySelectorAll('.votes>div')].map(d => [d.querySelector('h3').textContent, [...d.querySelectorAll('span')].map(x => x.textContent + (x.className ? ':' + x.className : '')).join()])));
    // Waits for the answer. picks: what Asha, Ravi and Maya picked, or null. When all three have, it must come well before the 10 seconds are up
    const done = async picks => {
      const t0 = s.g.at; U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.ph === 'done'; }, picks.includes(null) ? 130 : 50, 100), 'the question should end' + (picks.includes(null) ? '' : ' as soon as everyone has picked'));
      if (picks.includes(null)) U.assert(s.g.at - t0 >= 10000, `a question stays open for as long as was picked, not ${s.g.at - t0} ms`);
      const a = s.g.qs[s.g.i].a, names = ['Asha <b>', 'Ravi', 'Maya'], want = {};
      for (const [h, x] of [['Said fact', 1], ['Said fake', 0], ['No answer', null]]) { const L = names.filter((n, i) => picks[i] === x); if (L.length) want[h] = L.map(n => n + (x === null ? '' : x === a ? ':ok' : ':no')).join(); }
      for (const p of [host, phone, laptop]) { await p.waitForSelector('.told'); const got = JSON.stringify(await votes(p)); U.assert(got === JSON.stringify(want), `who said what is wrong: ${got} and not ${JSON.stringify(want)}`); }
      await U.sleep(600);                                                                                         // the first half second doesn't count here either
    };
    const pts = () => s.players.map(p => p.pts).join(), crowd = () => laptop.textContent('.grp');
    await host.click('text=Start the game'); await phone.waitForSelector('#cnt');

    // 1, a simple one: a tap, an arrow key on a laptop and one on the game screen. One try, and the game screen doesn't show who is right
    let q = await open(0); const game = texts(s.g.qs);
    for (const p of [host, phone, laptop]) U.assert(await p.textContent('.claim') === q.t && await p.textContent('.tell .tf b') === q.who && (await p.textContent('.qh .tag')) === '1 point' && await inView(p, '.claim') && await inView(p, '.pad') && await narrow(p), 'everyone sees the claim, its topic, what it is worth and both buttons');
    const heard = p => p.textContent('#aloud'); for (const p of [host, phone, laptop]) U.assert(await heard(p) === `${q.who}: ${q.t} Fact or fake?`, 'a screen reader reads the claim out: ' + await heard(p));
    const upright = phone.viewportSize(); await phone.setViewportSize({ width: 750, height: 342 }); U.assert(await inView(phone, '.claim') && await inView(phone, '.pad') && await narrow(phone), 'also on a phone held sideways'); await phone.setViewportSize(upright);
    await pick(phone, q.a); await phone.waitForSelector('.pad [aria-pressed=true][disabled]'); await phone.waitForSelector('text=Locked in!');      // it says so once the game screen has the pick
    U.assert(await phone.locator('.pad button[disabled]').count() === 2 && (await phone.textContent('.verd')).startsWith('Locked in!'), 'one try per question');
    await phone.evaluate(a => send(a), 1 - q.a);                                                                  // a page that tries again anyway
    await host.waitForSelector('.said .in'); await laptop.keyboard.press(q.a ? 'ArrowRight' : 'ArrowLeft'); await U.until(async () => (await state(host)).g.ans.length === 2); await U.sleep(200);
    s = await state(host); U.assert(s.g.ph === 'open' && s.g.ans.length === 2 && await host.locator('.said .in').count() === 2 && await host.locator('.said .ok, .said .no').count() === 0 && !/[×]/.test(await host.textContent('.said')), 'the game screen shows who has picked, not who is right');
    await host.keyboard.press(q.a ? 'ArrowLeft' : 'ArrowRight'); await done([q.a, 1 - q.a, q.a]);
    U.assert(pts() === '1,0,1', 'everyone who is right scores a point: ' + pts());
    for (const p of [host, phone, laptop]) U.assert((await p.textContent('.why')).startsWith(q.why) && (await p.textContent('.burst')).trim() === (q.a ? 'Fact!' : 'Fake!') && await p.locator('.nose').count() === (q.a ? 0 : 1) && await narrow(p), 'everyone sees the answer and why');
    U.assert((await phone.textContent('.verd.ok')) === 'You got it! +1 point' && (await laptop.textContent('.verd.no')).startsWith('Fooled you!') && (await crowd()) === '2 of 3 got it right.', 'players hear how they did');
    U.assert(await heard(phone) === `You got it! +1 point. ${q.a ? 'Fact' : 'Fake'}. ${q.why}` && await heard(laptop) === `Fooled you! No points. ${q.a ? 'Fact' : 'Fake'}. ${q.why}`, 'also those who use a screen reader: ' + await heard(phone));

    // 2: a phone picks while its connection is down for a few seconds, and then reloads. It can't pick again, and time runs out for the others
    await host.click('[data-a=next]'); q = await open(1); await phone.evaluate(() => { const r = PH.r, pub = r.pub; r.pub = () => {}; setTimeout(() => { r.pub = pub; }, 4000); });
    await pick(phone, q.a); await U.sleep(1000); U.assert((await state(host)).g.ans.length === 0 && (await phone.textContent('.verd')).startsWith('Answer sent'), 'nothing gets through while the connection is down, and the phone doesn’t say that it did'); await host.waitForSelector('.said .in');
    await phone.reload(); await phone.waitForSelector('.verd'); U.assert(await phone.locator('.pad button[disabled]').count() === 2, 'a reload doesn’t give another try');
    await done([q.a, null, null]); U.assert(pts() === '2,0,1' && (await laptop.textContent('.verd')).startsWith('No answer') && (await crowd()) === 'Asha <b> got it right.', 'time runs out for those who didn’t pick: ' + pts());

    // 3, a hard one: it has a character's name on it and is worth 2 points
    await host.keyboard.press('ArrowRight'); q = await open(2);
    U.assert(q.pts === 2 && FACTS.HARD.includes(q.who) && await laptop.textContent('.tell .tf b') === q.who && (await laptop.textContent('.tag.pro')) === '★ 2 points', 'a hard one says who it comes from and what it is worth');
    if (!ctx.broker) {
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'ans', dev: 'x', team: 0, k: s.g.id + ':' + s.g.n, a: q.a, ms: 1, id: 'x' } })); await U.sleep(300); ws.close(1000);
      U.assert((await state(host)).g.ans.length === 0, 'an answer from a device with no seat is ignored');
    }
    await pick(host, q.a); U.assert((await host.textContent('.verd')).startsWith('Locked in!') && await host.locator('.pad button[disabled]').count() === 2 && await host.locator('.pad [aria-pressed=true]').count() === 0, 'the game screen, which everybody may be looking at, doesn’t show what was picked there');
    for (const p of [phone, laptop]) await pick(p, q.a); await done([q.a, q.a, q.a]); U.assert(pts() === '4,2,3' && (await crowd()) === 'Nobody was fooled!' && (await phone.textContent('.verd.ok')) === 'You got it! +2 points', 'a hard one scores 2: ' + pts());

    // 4: reloading the game screen pauses the game and swaps the statement for another simple one. The next question then comes by itself
    await host.click('[data-a=next]'); q = await open(3); await host.reload(); await host.waitForSelector('[data-a=resume]');
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'ready' && s.g.hold; }, 20, 100) && s.g.qs[3].pts === 1 && !game.includes(s.g.qs[3].t) && pts() === '4,2,3', 'a reload pauses, keeps the scores and asks something else');
    U.assert(await host.evaluate(() => G.showMs) === 8000, 'there are 8 seconds to read an answer'); await host.evaluate(() => { G.showMs = 4000; }); await host.click('[data-a=resume]'); q = await open(3);
    for (const p of [phone, laptop, host]) await pick(p, 1 - q.a); await done([1 - q.a, 1 - q.a, 1 - q.a]); U.assert(pts() === '4,2,3' && (await crowd()) === 'Everybody was fooled!', 'wrong answers cost nothing: ' + pts());
    q = await open(4); U.assert(q.pts === 2, 'the last one is hard'); await pick(laptop, q.a); await pick(phone, 1 - q.a); await pick(host, 1 - q.a); await done([1 - q.a, q.a, 1 - q.a]); U.assert(pts() === '4,4,3', 'scores add up: ' + pts());

    // The end, and another game with other statements
    await host.waitForSelector('text=Play again'); await phone.waitForSelector('.win h1');
    U.assert((await phone.textContent('.win h1')) === 'It’s a tie: Asha <b> and Ravi' && (await host.locator('.rank.full small').allTextContents()).join() === '3 right,2 right,2 right', 'the final scores');
    const got = await laptop.evaluate(() => window.got), early = got.filter(x => x.ph !== 'done');
    U.assert(early.length > 5 && got.length > early.length && early.every(x => (x.ph !== 'ready' || !('t' in x)) && !('why' in x) && !('a' in x) && !('win' in x) && x.ans.every(y => Object.keys(y).join() === 'i')), 'no claim before its question starts, and no answer, reason or who is right before it is over');
    for (const p of [host, phone, laptop]) U.assert(await narrow(p), 'no sideways scroll at the end');
    // The next game may be started on anyone's device, so each of them must know what was asked in this one: five statements, and the one that was swapped
    const [h, a, r] = await Promise.all([host, phone, laptop].map(p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-fact-seen') || '[]'))));
    U.assert(h.length === 6 && a.join() === h.join() && r.join() === h.join() && await phone.evaluate(had => FACTS.make(15, 'mix', JSON.parse(localStorage.getItem('who-what-fact-seen'))).every(q => !had.includes(q.t)), h), 'players’ own devices remember the statements too, so a game that one of them starts next has others');
    const left = await host.evaluate(() => {                              // as if this device had already had all the simple ones but these eight
      const had = JSON.parse(localStorage.getItem('who-what-fact-seen')), easy = FACTS.ALL.filter(q => q.pts === 1 && !had.includes(q.t)), left = [...easy.filter(q => q.a).slice(0, 4), ...easy.filter(q => !q.a).slice(0, 4)].map(q => q.t);
      localStorage.setItem('who-what-fact-seen', JSON.stringify([...had, ...easy.map(q => q.t).filter(t => !left.includes(t))])); return had.length === 6 ? left : [];
    });
    await U.sleep(600); await host.click('[data-a=again]'); await open(0); U.assert(pts() === '0,0,0' && s.players.every(p => p.right === 0) && left.length === 8 && s.g.qs.filter(q => q.pts === 1).every(q => left.includes(q.t)), 'another game starts from zero, with statements this device hasn’t had');

    U.assert(await host.evaluate(() => { S.g.at -= 10100; answer(S.players[1], 1, 10100, keyNow()); S.g.at += 10100; return S.g.ans.length; }) === 0, 'an answer that comes after the time is up doesn’t count');

    // Skip. Then a player who is away for a moment, and leaves for good later. On the relays it takes 45 seconds to notice that, so there the game screen is told
    const ends = why => U.until(async () => { s = await state(host); return s.g.ph === 'done'; }, 60, 100).then(ok => U.assert(ok, why));
    await host.click('[data-a=skip]'); await ends('a question can be skipped'); U.assert(pts() === '0,0,0' && (await crowd()) === 'Nobody answered in time.', 'without points');
    const url = phone.url(), gone = async () => { if (ctx.broker) await host.evaluate(() => hostMsg('sys', { t: 'bye', dev: S.players[0].dev })); U.assert(await U.until(() => host.evaluate(() => !online(S.players[0])), 60, 50), 'the game screen notices that a player has left'); };
    const picked = n => U.until(async () => (await state(host)).g.ans.length === n, 60, 50);
    await U.sleep(600); await host.click('[data-a=next]'); q = await open(1); await pick(laptop, q.a); await picked(1); await phone.goto('about:blank'); await gone(); await pick(host, q.a);
    U.assert((await state(host)).g.ph === 'open', 'a question still waits for someone who has just left'); await phone.goto(url); await phone.waitForSelector('.pad button:not([disabled])'); await pick(phone, q.a); await done([q.a, q.a, q.a]); U.assert(pts() === '1,1,1', 'and they can still pick when they are back: ' + pts());
    await host.click('[data-a=next]'); q = await open(2); await pick(laptop, q.a); await pick(host, q.a); await picked(2); U.assert((await state(host)).g.ph === 'open', 'two of three have picked');
    const t0 = s.g.at, t1 = Date.now(); await phone.close(); await gone(); await ends('a question doesn’t wait for someone who left'); U.assert(pts() === '1,3,3' && s.g.at - t1 >= 3000 && s.g.at - t0 < 9500, `it goes on without them, 3 seconds later: ${pts()}, ${s.g.at - t1} ms`); await U.sleep(600);
    await host.click('[data-a=next]'); q = await open(3, [laptop]); await pick(laptop, q.a); await pick(host, q.a); await ends('and neither does the next one'); U.assert(s.g.ans.length === 2 && pts() === '1,4,4', 'two are left: ' + pts());

    // Anyone with the room code can send made-up game state on a public relay. A player's page must show it as text, if at all
    const raw = await laptop.evaluate(() => {
      const x = '"><u>x</u>', st = readState({ t: 'state', g: 'fact', ts: Date.now(), v: 'play', set: {}, players: [{ n: x, c: x, s: x, d: x }, { n: x }], q: { ph: 'done', k: x, t: x, who: x, why: x, pts: x, a: 1, ans: [{ i: 0, ok: 1, ms: x }] } }), d = document.createElement('div');
      remember(st.q); if (localStorage.getItem('who-what-fact-seen').includes(x)) return ['kept'];
      d.innerHTML = G.tag(st) + G.open(st) + G.done(st); return [d.querySelectorAll('u').length, d.querySelector('.claim').textContent === x];
    });
    U.assert(raw.join() === '0,true', 'text from the network is shown as text, and not remembered');

    // A full room on a small laptop, with the longest statement there is
    await host.setViewportSize({ width: 1366, height: 625 }); await host.evaluate(() => { openQ = nextQ = () => {}; for (let i = S.players.length; i < 12; i++) addPlayer('Commander Waffle ' + i, { dev: 'full' + i }); });
    for (const [ph, sel] of [['open', '.claim, .pad button, .ctrl .btn'], ['done', '.verd, .burst, .why, #nxt, .ctrl .btn']]) {
      await host.evaluate(ph => { const len = q => (q.t + q.why).length, g = S.g; g.qs[g.i] = [...FACTS.ALL].sort((x, y) => len(y) - len(x))[0]; Object.assign(g, { ph, n: g.n + 1, at: Date.now(), ans: ph === 'open' ? [] : S.players.map((p, i) => ({ pid: p.pid, ms: 2000, ok: i % 2 === 0 })) }); render(); }, ph);
      U.assert(await U.until(async () => await U.hidden(host, sel) === 0, 20, 100), `with twelve players, the game screen on a small laptop still shows all of ${sel}`);
    }
    for (const [width, height] of [[1366, 625], [1280, 720], [768, 1024]]) {
      await host.setViewportSize({ width, height }); const under = await host.evaluate(() => [...FACTS.EASY, ...FACTS.HARD].filter(who => {
        const g = S.g, box = x => document.querySelector(x).getBoundingClientRect(); g.qs[g.i] = FACTS.ALL.find(q => q.who === who); g.n++; render();
        const a = box('.tell .tf b'), b = box('.tell .claim'); return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
      }));
      U.assert(!under.length, `at ${width}x${height}, the name of who is talking must not be under the speech bubble: ${under.join()}`);
    }
    U.noErrors(errs);
  }
};
