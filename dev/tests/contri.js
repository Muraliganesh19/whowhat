// Who Da Contri?: the countries, their photos and how a game picks them, then a whole game with someone at the game screen ("host" here) who also plays, and two players on their own screens.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { devices } = require('playwright');
const U = require('./util');
const COUNTRIES = require('../../site/contri/questions');
const PHOTOS = require('../../site/contri/photos');
const RECORD = require('../photos.json');
const DIR = path.join(__dirname, '../../site/contri');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-contri-v1')));
const pick = (p, a) => p.click(`.pad [data-d="${a}"]`);
const wrong = q => (q.a + 1) % 4;

async function checkCountries() {
  const { ALL } = COUNTRIES, names = ALL.map(c => c.name), ids = [], credits = fs.readFileSync(path.join(DIR, 'credits.html'), 'utf8').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  U.assert(ALL.length >= 40 && new Set(names).size === ALL.length && Object.keys(PHOTOS).sort().join() === [...names].sort().join(), 'at least 40 different countries, and all of them have photos. After a change to questions.js, run npm run photos');
  for (const c of ALL) {
    U.assert(c.pics.length === 3 && c.near.length >= 5 && new Set(c.near).size === c.near.length && !c.near.some(x => c.not.includes(x) || x === c.name), `${c.name} needs three pictures and at least five countries that are easy to mix up with it, none of which share a clue with it`);
    for (const x of [c.name, ...c.near]) U.assert(x.length <= 30 && /^[A-Z][A-Za-z ]+$/.test(x), `“${x}” looks wrong`);
    c.pics.forEach((p, i) => {
      const [id, grid] = PHOTOS[c.name][i], r = RECORD[id]; ids.push(id);
      U.assert(p.t.length <= 45 && !/[—–'"]/.test(p.t), `“${p.t}” is too long, or its text looks wrong`);
      U.assert(r && r.file === p.file.replace(/_/g, ' ') && r.cut.join() === p.cut.join(), `${c.name}: the photo of “${p.t}” isn't the one in the list. Run npm run photos`);
      U.assert(/^(public domain|cc0( 1\.0)?|cc by(-sa)? \d\.\d( [a-z]+)?)$/i.test(r.lic) && r.by && credits.includes(r.page) && credits.includes(r.by) && credits.includes(r.file), `${c.name}: “${p.t}” needs a free license and a line on the credits page`);
      U.assert(i === 0 ? grid === undefined : /^[0-9a-f]{288}$/.test(grid), `${c.name}: the food and the thing have colored squares`);
    });
  }
  U.assert(new Set(ids).size === ids.length && ids.every(id => /^[0-9a-f]{10}$/.test(id)) && fs.readdirSync(path.join(DIR, 'img')).sort().join() === ids.map(id => id + '.webp').sort().join(), 'every photo is there once, with a name that says nothing, and there are no others');
  let sum = 0;
  await Promise.all(ALL.flatMap(c => PHOTOS[c.name].map(async ([id], i) => {
    const f = path.join(DIR, 'img', id + '.webp'), m = await sharp(f).metadata(), kb = fs.statSync(f).size / 1024; sum += kb;
    U.assert(m.format === 'webp' && Math.abs(m.width / m.height - (i ? 4 / 3 : 4 / 5)) < .02 && m.width >= 320 && kb < 200, `${c.name}, picture ${i + 1}: ${m.width}x${m.height}, ${Math.round(kb)} kB`);
  })));
  U.assert(sum < 9000, `all photos together are ${Math.round(sum)} kB`);
}
function checkPicking() {
  const { ALL, find, make, swap } = COUNTRIES, places = [0, 0, 0, 0];
  for (const level of ['easy', 'tricky']) for (const n of [5, 10, 15]) for (let k = 0; k < 100; k++) {
    const g = make(n, level); g.push(swap(g, level));
    U.assert(g.length === n + 1 && new Set(g.map(q => q.c)).size === n + 1, `${level}, ${n}: no country comes twice, also not after a pause`);
    for (const q of g) {
      const c = find(q.c), rest = q.opts.filter(x => x !== q.c); places[q.a]++;
      U.assert(q.opts.length === 4 && rest.length === 3 && new Set(rest).size === 3 && q.opts[q.a] === q.c && !rest.some(x => c.not.includes(x)), `four different countries, and none that fits a clue as well: ${q.opts}, for ${q.c}`);
      U.assert(rest.every(x => level === 'tricky' ? c.near.includes(x) : find(x).part !== c.part), `${level}: the wrong countries for ${q.c} are ${rest}`);
    }
  }
  const all = places.reduce((x, y) => x + y); U.assert(places.every(x => x > all * .2 && x < all * .3), 'the right one is in each place equally often: ' + places);
  const names = ALL.map(c => c.name), left = names.slice(0, 12); U.assert(make(12, 'easy', names.slice(12)).every(q => left.includes(q.c)), 'countries this device hasn’t had come first');
  // Once this device has had them all, the ones from longest ago come back, but not the same games again
  const again = Array.from({ length: 20 }, () => make(10, 'easy', names).map(q => q.c));
  U.assert(again.flat().every(c => names.indexOf(c) < names.length / 2 + 10) && new Set(again.map(g => g.slice().sort().join())).size > 10, 'after that, some from longer ago come back, and never just the same games as before');
}

module.exports = {
  name: 'Who Da Contri?: the countries and their photos, joining, one clue after the other, 3, 2, 1, 0 and -1 points, reloads, players who leave, made-up messages',
  async run(browser, ctx) {
    await checkCountries(); checkPicking();
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.contriUrl(ctx)); await host.click('.mode.on [data-a=mode]');
    const room = (await state(host)).room; U.assert(/^C[A-Z]{3}$/.test(room), 'Who Da Contri? codes start with C: ' + room);
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone'), laptop = await U.newPage(browser, { viewport: { width: 1280, height: 720 } }, errs, 'laptop');
    // Keep every question message the laptop gets, to check at the end that none gave anything away early
    await laptop.addInitScript(() => { const o = JSON.parse; window.got = []; JSON.parse = (...a) => { const m = o(...a), q = m && (m.q || (m.m && m.m.q)); if (q) window.got.push(o(JSON.stringify(q))); return m; }; });
    const join = async (p, name) => { await p.waitForSelector('#pname'); await p.fill('#pname', name); await p.click('#namef [type=submit]'); U.assert(await U.until(async () => (await p.textContent('#stage')).includes('Waiting for the game to start')), name + ' gets in'); };
    await phone.goto(U.homeUrl(ctx)); await phone.fill('#room', room); await phone.click('#join button'); await join(phone, 'Asha <b>');
    await laptop.goto(U.contriUrl(ctx, room)); await join(laptop, 'Ravi');
    U.assert((await host.textContent('#stage')).includes('Time for each clue'), 'the clock is for each clue');
    const [credits] = await Promise.all([host.context().waitForEvent('page'), host.click('.note [href="credits.html"]')]); await credits.waitForLoadState(); U.assert(await credits.locator('li').count() === COUNTRIES.ALL.length * 3 && !(await host.isVisible('#modal')), 'the photo credits open beside the game'); await credits.close();
    await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=set][data-k=secs][data-v="5"]');

    let s; const inView = (p, sel) => p.evaluate(x => [...document.querySelectorAll(x)].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), sel), narrow = p => p.evaluate(() => { const x = document.querySelector('#stage'); return x.scrollWidth <= x.clientWidth; });
    const photos = p => p.evaluate(() => [...document.querySelectorAll('.pic')].map(f => { const i = f.querySelector('[src^="img/"]'); return i ? i.getAttribute('src').slice(4, -5) : ''; }).join());
    const shown = (q, clue) => PHOTOS[q.c].map(([id], i) => i <= clue ? id : '').join();
    const open = async (i, on = [phone, laptop]) => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `round ${i + 1} should open`); const q = s.g.qs[i]; for (const p of on) await p.waitForFunction(id => { const i = document.querySelector('.pic [src^="img/"]'); return i && i.getAttribute('src').includes(id) && document.querySelector('.pad'); }, PHOTOS[q.c][0][0]); await U.sleep(550); return q; };
    const clue = async (n, why) => { U.assert(await U.until(async () => { s = await state(host); return s.g.clue === n; }, 70, 100), why); for (const p of [phone, laptop]) await p.waitForFunction(n => document.querySelectorAll('.pic [src^="img/"]').length === n + 1, n); };
    const votes = async p => Object.fromEntries(await p.evaluate(() => [...document.querySelectorAll('.votes>div')].map(d => [d.querySelector('h3').textContent, [...d.querySelectorAll('span')].map(x => x.textContent + (x.className ? ':' + x.className : '')).join()])));
    const ends = async why => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.ph === 'done'; }, 180, 100), why); await Promise.all([host, phone, laptop].filter(p => !p.isClosed()).map(p => p.waitForSelector('.ans'))); await U.sleep(600); };
    const next = async i => { await host.click('[data-a=next]'); return open(i); };
    const pts = () => s.players.map(p => p.pts).join(), heard = p => p.textContent('#aloud');
    await host.fill('#myname', 'Maya'); await host.click('#mename button'); await host.click('text=Start the game'); await phone.waitForSelector('#cnt');

    // 1: right with one, right with two and wrong with three clues. Nobody sees who was right before it's over
    let q = await open(0); const game = s.g.qs.map(x => x.c), t0 = s.g.at;
    for (const p of [host, phone, laptop]) {
      U.assert(await photos(p) === shown(q, 0) && await p.locator('.pic .sq').count() === 2 && (await p.locator('.pic .lab').allTextContents()).join() === 'Food?,Famous thing?', 'at first only the person is clear: ' + await photos(p));
      U.assert((await p.locator('.pad button').allTextContents()).map(x => x.replace(/^\d/, '')).join() === q.opts.join() && (await p.textContent('.qh .tag')) === '★ 3 points', 'with four countries to pick from, for 3 points');
      U.assert(await inView(p, '.pic, .pad button') && await narrow(p) && await p.evaluate(() => [...document.querySelectorAll('.pic')].every((f, i) => { const r = f.getBoundingClientRect(); return r.width > 90 && Math.abs(r.width / r.height - (i ? 4 / 3 : 4 / 5)) < .05; })), 'all of it in sight, and no picture is squeezed');
      U.assert(await heard(p) === `Round 1. ${q.opts.slice(0, 3).join(', ')} or ${q.opts[3]}? 3 points.`, 'a screen reader reads out the countries: ' + await heard(p));
    }
    const upright = phone.viewportSize(); await phone.setViewportSize({ width: 750, height: 342 }); U.assert(await inView(phone, '.pic, .pad button') && await narrow(phone), 'also on a phone held sideways'); await phone.setViewportSize(upright);
    await laptop.keyboard.press(String(q.a + 1)); await laptop.waitForSelector('text=Locked in!'); U.assert(await laptop.locator('.pad button[disabled]').count() === 4 && await laptop.locator('.pad [aria-pressed=true]').count() === 1, 'one try in each round');
    await laptop.evaluate(a => send(a), wrong(q)); await host.waitForSelector('.said .in');
    await clue(1, 'the food comes by itself'); U.assert(s.g.at === t0 && s.g.up - t0 >= 5000 && s.g.up - t0 < 5400, `after the 5 seconds that were picked: ${s.g.up - t0} ms`);
    for (const p of [host, phone, laptop]) U.assert(await photos(p) === shown(q, 1) && (await p.textContent('.qh .tag')) === '★ 2 points' && await heard(p) === 'Food is showing. 2 points.', 'everyone sees the food, for 2 points');
    U.assert(await laptop.locator('.pad button[disabled]').count() === 4 && (await laptop.textContent('.verd')).startsWith('Locked in!'), 'a new clue doesn’t give another try');
    await U.sleep(200); await host.keyboard.press(String(q.a + 1)); await U.sleep(400);
    U.assert((await state(host)).g.ans.length === 2 && await host.locator('.said .in').count() === 2 && await host.locator('.said .ok, .said .no').count() === 0 && (await host.locator('.rank em').allTextContents()).join() === '0,0,0' && await host.locator('.pad [aria-pressed=true]').count() === 0, 'the game screen shows who has picked, not what, not who is right and no points yet');
    U.assert((await host.textContent('[data-a=skip]')) === 'Next clue', 'there is a button for who can’t wait'); await host.click('[data-a=skip]'); await clue(2, 'the famous thing comes with the button');
    await host.evaluate(() => A.skip()); U.assert((await state(host)).g.ph === 'open' && (await host.textContent('[data-a=skip]')) === 'Show the answer', 'the second half of a double click doesn’t show the answer');
    U.assert(await photos(phone) === shown(q, 2) && (await phone.textContent('.qh .tag')) === '★ 1 point' && await phone.locator('.pic .lab').count() === 0, 'now all three are clear, for 1 point');
    await pick(phone, wrong(q)); await ends('the round is over as soon as everyone has picked'); U.assert(pts() === '-1,3,2' && Date.now() - t0 < 14000, 'the earlier, the more, and a wrong pick costs a point: ' + pts());
    const t = COUNTRIES.find(q.c).pics.map(x => x.t);
    for (const p of [host, phone, laptop]) {
      U.assert((await p.textContent('.ans')) === `It’s ${COUNTRIES.the(q.c)}!` && await photos(p) === shown(q, 2) && (await p.locator('.pic figcaption').allTextContents()).join() === t.join() && await narrow(p), 'everyone sees the country, and what is on the pictures');
      U.assert(JSON.stringify(await votes(p)) === JSON.stringify({ Right: 'Ravi+3:ok,Maya+2:ok', Wrong: 'Asha <b>−1:no' }), 'and who got what: ' + JSON.stringify(await votes(p)));
    }
    U.assert((await laptop.textContent('.verd.ok')) === 'You got it! +3 points' && (await phone.textContent('.verd.no')) === 'Not this time. −1 point' && (await phone.textContent('.ps')).startsWith('-1'), 'players hear how they did, and a phone can show less than zero');
    U.assert(await heard(phone) === `Not this time. −1 point. It’s ${COUNTRIES.the(q.c)}. ${t.join('. ')}.`, 'also with a screen reader: ' + await heard(phone));

    // 2: what counts is the clue that was on a player's own screen. A phone whose connection is down for a while and then reloads can't pick again
    q = await next(1); await phone.evaluate(() => { const r = PH.r, pub = r.pub; r.pub = () => {}; setTimeout(() => { r.pub = pub; }, 1500); });
    await laptop.evaluate(() => { const r = PH.r, pub = r.pub; r.pub = (...a) => setTimeout(() => pub.apply(r, a), 700); });       // a slow line
    await pick(laptop, q.a); await host.click('[data-a=skip]'); U.assert((await state(host)).g.ans.length === 0, 'the pick is still on its way when the next clue comes'); await U.until(async () => (await state(host)).g.ans.length === 1, 30, 100); s = await state(host); U.assert(s.g.ans[0].w === 3, 'and it’s still worth 3 points: ' + s.g.ans[0].w);
    await phone.waitForFunction(() => document.querySelectorAll('.pic [src^="img/"]').length === 2); await pick(phone, q.a); U.assert((await phone.textContent('.verd')).startsWith('Answer sent') || (await phone.textContent('.verd')).startsWith('Locked in'), 'the phone has picked');
    U.assert(await U.until(async () => (await state(host)).g.ans.length === 2, 40, 100) && (await state(host)).g.ans[1].w === 2, 'a pick gets through once the line is back');
    await phone.reload(); await phone.waitForSelector('.verd'); U.assert(await phone.locator('.pad button[disabled]').count() === 4, 'a reload doesn’t give another try');
    const from = s.g.at; await ends('time runs out for Maya'); U.assert(s.g.at - from >= 15000 && s.g.at - from < 16500, `after three times 5 seconds: ${s.g.at - from} ms`); U.assert(pts() === '1,6,2' && (await votes(host))['No pick'] === 'Maya' && (await host.textContent('.verd')).startsWith('No pick'), 'who doesn’t pick gets nothing and loses nothing: ' + pts());

    // 3: messages that aren't fair, then a reload of the game screen, which pauses the game and brings another country
    q = await next(2);
    if (!ctx.broker) {
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'ans', dev: 'x', team: 0, k: s.g.id + ':' + s.g.n, a: q.a, ms: 1, id: 'x' } })); await U.sleep(300); ws.close(1000);
      U.assert((await state(host)).g.ans.length === 0, 'an answer from a device with no seat is ignored');
    }
    U.assert(await host.evaluate(() => { const g = S.g, at = g.at; g.at = Date.now() - 7000; g.clue = 1; answer(S.players[1], g.qs[g.i].a, 100, keyNow()); const w = g.ans[0].w; g.ans = []; g.at = at; g.clue = 0; return w; }) === 2, 'a page that says it picked before the clue came gets the points of that clue');
    U.assert(await host.evaluate(() => { const g = S.g, at = g.at; g.at = Date.now() - 15100; answer(S.players[1], 1, 15100, keyNow()); g.at = at; return g.ans.length; }) === 0, 'and one that comes after the time is up doesn’t count');
    await host.reload(); await host.waitForSelector('[data-a=resume]');
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'ready' && s.g.hold; }, 20, 100) && !game.includes(s.g.qs[2].c) && pts() === '1,6,2', 'a reload pauses, keeps the scores and brings another country');
    U.assert(await host.evaluate(() => G.showMs) === 7000, 'there are 7 seconds to look at an answer'); await host.click('[data-a=resume]'); q = await open(2);
    await pick(phone, wrong(q)); await pick(laptop, wrong(q)); await pick(host, wrong(q)); await ends('everyone is wrong'); U.assert(pts() === '0,5,1' && !('Right' in await votes(host)), 'everyone loses a point: ' + pts());

    // 4: the next round comes by itself. Someone who left isn't waited for
    U.assert(await U.until(async () => (await state(host)).g.i === 3, 90, 100), 'the next round comes by itself'); q = await open(3); await pick(laptop, q.a); await pick(host, q.a);
    U.assert(await U.until(async () => (await state(host)).g.ans.length === 2, 30, 100) && (await state(host)).g.ph === 'open', 'two of three have picked');
    const url = phone.url(); await phone.goto('about:blank'); if (ctx.broker) await host.evaluate(() => hostMsg('sys', { t: 'bye', dev: S.players[0].dev }));
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'done'; }, 60, 100) && pts() === '0,8,4', 'the round goes on without someone who left: ' + pts()); await phone.goto(url); await phone.waitForSelector('.ans');

    // 5: the button after the last clue, the end, and another game with other countries
    await U.sleep(600); q = await next(4); for (const n of [1, 2]) { await host.click('[data-a=skip]'); await clue(n, 'the button brings the next clue'); await U.sleep(550); } await host.click('[data-a=skip]'); await ends('after the last one it shows the answer'); U.assert(pts() === '0,8,4' && Object.keys(await votes(host)).join() === 'No pick', 'without points: ' + pts());
    const rounds = (await state(host)).g.qs.map(x => x.c); await host.click('[data-a=next]'); await host.waitForSelector('text=Play again'); await phone.waitForSelector('.win h1');
    // The next game may be started on anyone's device, so each of them must know what was in this one. The game screen has also had the one that was swapped
    const had = await Promise.all([host, phone, laptop].map(p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-contri-seen') || '[]'))));
    U.assert(had[1].join() === rounds.join() && had[2].join() === rounds.join() && had[0].length === rounds.length + 1 && rounds.every(c => had[0].includes(c)), `every device remembers the countries: ${JSON.stringify(had)}`);
    U.assert(await phone.evaluate(rounds => G.make({ n: 10, level: 'easy' }, seen()).every(q => !rounds.includes(q.c)), rounds), 'so a game that a player starts next has others');
    const none = await phone.evaluate(() => { const n = seen().length; remember({ ph: 'open', o: COUNTRIES.ALL.slice(-4).map(c => c.name), a: 0 }); remember({ ph: 'done', o: ['<u>x</u>'], a: 0 }); return seen().length - n; }); U.assert(none === 0, 'a player’s device remembers nothing before the answer is out, and nothing that isn’t in the list');
    U.assert((await phone.textContent('.win h1')) === 'Ravi wins!' && (await host.locator('.rank.full small').allTextContents()).join() === '3 right,2 right,1 right' && (await host.locator('.rank.full em').allTextContents()).join() === '8,4,0', 'the final scores');
    const got = await laptop.evaluate(() => window.got), early = got.filter(x => x.ph !== 'done');
    U.assert(early.length > 5 && got.length > early.length && early.every(x => (x.ph !== 'ready' || !('p' in x)) && !('t' in x) && !('a' in x) && !('win' in x) && !('c' in x) && x.ans.every(y => Object.keys(y).join() === 'i') && (!x.p || x.p.every((id, i) => !!id === i <= x.clue))), 'no picture before its time, no answer and nobody’s points before the round is over');
    await U.sleep(600); await host.click('[data-a=again]'); q = await open(0); U.assert(pts() === '0,0,0' && !s.g.qs.some(x => game.includes(x.c)), 'another game starts from zero, with countries this device hasn’t had');

    // Anyone with the room code can send made-up game state on a public relay. A player's page must show it as text, if at all
    const raw = await laptop.evaluate(() => {
      const x = '"><u>x</u>', st = ph => readState({ t: 'state', g: 'contri', ts: Date.now(), v: 'play', set: {}, players: [{ n: x, c: x, s: -500, d: x }, { n: x }], q: { ph, k: x, o: [x, x, x, x], p: [x, x, x], g: [x, x], t: [x, x, x], clue: 9, a: 1, ans: [{ i: 0, ok: 1, ms: x, w: x }] } }), d = document.createElement('div'), done = st('done');
      d.innerHTML = G.tag(st('open')) + G.open(st('open')) + G.done(done); return [d.querySelectorAll('u').length, d.querySelectorAll('.pic img').length, d.querySelector('.ans b').textContent === x, done.players[0].s, done.q.clue, readState({ t: 'state', g: 'contri', ts: 1, v: 'play', players: [], q: { ph: 'open' } }).q.o.join()];
    });
    U.assert(raw.join() === '0,0,true,-99,2,,,,', 'text from the network is shown as text, and only real photos are: ' + raw);

    // A full room on a small laptop, with the longest names there are. The same on a television on which nobody plays: there the countries are under the pictures
    await host.setViewportSize({ width: 1366, height: 625 }); await host.evaluate(() => { openQ = nextQ = clueUp = () => {}; for (let i = S.players.length; i < 12; i++) addPlayer('Commander Waffle ' + i, { dev: 'full' + i }); });
    const show = ph => host.evaluate(ph => { const g = S.g, c = [...COUNTRIES.ALL].sort((x, y) => Math.max(...y.pics.map(p => p.t.length)) - Math.max(...x.pics.map(p => p.t.length)))[0]; g.qs[g.i] = { c: c.name, opts: ['Bosnia and Herzegovina', c.name, 'Trinidad and Tobago', 'Papua New Guinea'], a: 1 }; Object.assign(g, { ph, clue: 2, n: g.n + 1, at: Date.now(), ans: ph === 'open' ? [] : S.players.map((p, i) => ({ pid: p.pid, ms: 2000, ok: i % 2 === 0, w: i % 2 ? -1 : 2 })) }); render(); }, ph);
    const fits = async (sel, who) => U.assert(await U.until(async () => await U.hidden(host, sel) === 0, 20, 100), `${who} shows all of ${sel}`);
    await show('open'); await fits('.pic, .pad button, .ctrl .btn', 'with twelve players, the game screen on a small laptop'); await show('done'); await fits('.verd, .ans, .pic, #nxt, .ctrl .btn', 'with twelve players, the game screen on a small laptop');
    await host.setViewportSize({ width: 1920, height: 1080 }); await host.evaluate(() => { S.players.find(p => p.me).me = false; });
    await show('open'); U.assert(await host.locator('.pad button').count() === 0 && await host.locator('.pad span').count() === 4, 'a screen that nobody plays on only shows the countries'); await fits('.pic, .pad span, .said, .ctrl .btn', 'a television'); await show('done'); await fits('.ans, .pic, .votes, #nxt, .ctrl .btn', 'a television');
    U.noErrors(errs);
  }
};
