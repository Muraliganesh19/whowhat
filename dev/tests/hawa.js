// IPL HAWA: the cricketers, their photos and how a game picks them, then a whole game in words with someone at the game screen ("host" here) who also
// plays and two players on their own screens, and a game with photos.
const fs = require('fs');
const { join } = require('path');
const sharp = require('sharp');
const { devices } = require('playwright');
const U = require('./util');
const CRICKETERS = require('../../site/hawa/questions');
const PHOTOS = require('../../site/hawa/photos');
const RECORD = require('../faces.json');
const FACES = require('../faces');
const DIR = join(__dirname, '../../site/hawa');
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-hawa-v1')));
const pick = (p, a) => p.click(`.pad [data-d="${a}"]`);
const wrong = q => (q.a + 1) % 4;
const path = x => x.teams.join(' ');

function checkCricketers() {
  const { ALL, TEAMS, ROLES, UPTO, pool } = CRICKETERS, only = f => new Set(ALL.map(f)).size === ALL.length;
  U.assert(ALL.length >= 60 && only(x => x.name) && only(x => x.fame), 'at least 60 different cricketers, each famous for something else');
  U.assert(/^IPL 20\d\d$/.test(UPTO), 'the setup screen says up to which season the teams count: ' + UPTO);
  for (const [t, [name, bg, fg]] of Object.entries(TEAMS)) {
    U.assert(/^[A-Z]{2,4}$/.test(t) && name.length <= 27 && [bg, fg].every(c => /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(c)) && ALL.some(x => x.teams.includes(t)), `${t}: a short name, a full name and two colors, and somebody played for it`);
    const lum = c => { const h = c.length === 4 ? [...c.slice(1)].map(x => x + x) : c.slice(1).match(/../g), [r, g, b] = h.map(x => { const v = parseInt(x, 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, [hi, lo] = [lum(bg), lum(fg)].sort((x, y) => y - x);
    U.assert((hi + .05) / (lo + .05) >= 4.5, `${t}: its text is easy to read on its color: ${((hi + .05) / (lo + .05)).toFixed(1)}`);
  }
  for (const x of ALL) {
    U.assert(x.name.length <= 22 && /^[A-Z][A-Za-z .-]+$/.test(x.name) && x.from && ROLES[x.role], `“${x.name}”, ${x.role}, ${x.from}: something looks wrong`);
    U.assert(x.teams.length >= 1 && x.teams.length <= 6 && x.teams.every((t, i) => TEAMS[t] && t !== x.teams[i - 1]), `${x.name}: one to six known teams, and never the same one twice in a row: ${path(x)}`);
    U.assert(x.fame.length <= 62 && !/[—–'"<>]|\.$/.test(x.fame) && !x.name.split(' ').some(w => w.length > 2 && new RegExp(`\\b${w}\\b`, 'i').test(x.fame)), `${x.name}: “${x.fame}” is too long, has his name in it, or its text looks wrong`);
    for (const level of ['easy', 'tricky']) U.assert(pool(x, level).length >= 6, `${x.name}: only ${pool(x, level).length} wrong names at the level ${level}`);
  }
}
// Every photo is from somewhere that is named, has a license that allows this or an owner who is named, three parts, and a line on the credits page
async function checkPhotos() {
  const names = Object.keys(PHOTOS), ids = names.flatMap(n => PHOTOS[n][0]), credits = fs.readFileSync(join(DIR, 'credits.html'), 'utf8').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  U.assert(names.length >= 30 && names.every(CRICKETERS.find) && ids.every(id => /^[0-9a-f]{10}$/.test(id)) && new Set(ids).size === names.length * 3, 'at least 30 cricketers have a photo, in three parts whose names say nothing');
  U.assert(names.every(n => FACES.some(x => x[0] === n)) && FACES.every(([n, from]) => PHOTOS[n] || !(typeof from === 'string' || from.ok)), 'photos.js has the cricketers in dev/faces.js. After a change to that list, run npm run photos');
  U.assert(fs.readdirSync(join(DIR, 'img')).sort().join() === ids.map(id => id + '.webp').sort().join(), 'img/ has their parts and nothing else');
  let sum = 0;
  await Promise.all(names.flatMap(n => PHOTOS[n][0].map(async (id, k) => {
    const [, page, by, lic] = PHOTOS[n], r = RECORD[id], f = join(DIR, 'img', id + '.webp'), m = await sharp(f).metadata(), kb = fs.statSync(f).size / 1024; sum += kb;
    U.assert(r && r.name === n && r.part === k && r.page === page && by, `${n}: part ${k} isn't what dev/faces.json says`);
    U.assert(r.file ? page.startsWith('https://commons.wikimedia.org/wiki/File:') && /^(public domain|cc0( 1\.0)?|cc by(-sa)? \d\.\d( [a-z]+)?|godl-india)$/i.test(lic) : /^https:\/\//.test(page) && !lic, `${n}: a photo from Wikimedia Commons needs a free license, and any other the page it is on: ${lic}, ${page}`);
    U.assert(credits.includes(`<b>${n}</b>`) && credits.includes(page) && credits.includes(by), `${n}: the photo needs a line on the credits page`);
    U.assert(m.format === 'webp' && Math.abs(m.width / m.height - (k < 2 ? 3 : .8)) < .06 && m.width >= (k < 2 ? 100 : 240) && m.width <= 720 && kb < 150, `${n}: part ${k} is ${m.width}x${m.height} and ${Math.round(kb)} KB`);
  })));
  U.assert(sum < 4096, `the photos are ${Math.round(sum)} KB in all`);
}
// These checks run in the same program as every other test, whose clocks would run late while it is busy. So it stops for a moment every few games
const breath = () => new Promise(ok => setImmediate(ok));
async function checkPicking() {
  const { ALL, find, make, swap, pool } = CRICKETERS, places = [0, 0, 0, 0];
  for (const level of ['easy', 'tricky']) for (const n of [5, 10, 15]) for (let k = 0; k < 100; k++) {
    if (k % 5 === 0) await breath();
    const g = make(n, level); g.push(swap(g, level));
    U.assert(g.length === n + 1 && new Set(g.map(q => q.c)).size === n + 1, `${level}, ${n}: nobody comes twice, also not after a pause`);
    for (const q of g) {
      const c = find(q.c), rest = q.opts.filter(x => x !== q.c).map(find); places[q.a]++;
      U.assert(q.opts.length === 4 && rest.length === 3 && new Set(rest).size === 3 && rest.every(Boolean) && q.opts[q.a] === q.c && !rest.some(x => path(x) === path(c)), `four different names, and nobody else with the same teams: ${q.opts}, for ${q.c}`);
      U.assert(rest.every(x => x.teams.some(t => c.teams.includes(t)) === (level === 'tricky')), `${level}: the wrong names for ${q.c} are ${rest.map(x => x.name)}`);
      if (level === 'tricky') { const same = pool(c, level).filter(x => x.role === c.role).length; U.assert(rest.filter(x => x.role === c.role).length === Math.min(3, same), `tricky: as many as possible do what ${q.c} does: ${rest.map(x => x.name)}`); }
    }
  }
  const all = places.reduce((x, y) => x + y); U.assert(places.every(x => x > all * .2 && x < all * .3), 'the right one is in each place equally often: ' + places);
  const names = ALL.map(c => c.name), left = names.slice(0, 12); U.assert(make(12, 'easy', names.slice(12)).every(q => left.includes(q.c)), 'cricketers this device hasn’t had come first');
  // Once this device has had them all, the ones from longest ago come back, but not the same games again
  const again = Array.from({ length: 20 }, () => make(10, 'easy', names).map(q => q.c));
  U.assert(again.flat().every(c => names.indexOf(c) < names.length / 2 + 10) && new Set(again.map(g => g.slice().sort().join())).size > 10, 'after that, some from longer ago come back, and never just the same games as before');
  // With photos: only who has one is shown. A game of both takes turns, and asks in words for those without a photo, so that the others are left for a photo.
  // When only a few have none, they come now and then, and not all of them in every first game
  const has = Object.keys(PHOTOS), starts = [0, 0], some = ALL.slice(0, 30).map(c => c.name), most = ALL.slice(4).map(c => c.name); let few = 0;
  for (let k = 0; k < 60; k++) {
    if (k % 5 === 0) await breath();
    const shown = make(15, 'easy', [], 'photos', has), both = make(10, 'tricky', [], 'both', has), first = both[0].p ? 0 : 1; starts[first]++;
    U.assert(shown.every(q => q.p === 1 && has.includes(q.c)) && new Set(shown.map(q => q.c)).size === 15, 'a game of photos only has cricketers with a photo, and nobody twice');
    U.assert(both.every((q, i) => !!q.p === (i % 2 === first) && (!q.p || has.includes(q.c))) && new Set(both.map(q => q.c)).size === 10, 'a game of both takes turns: ' + both.map(q => q.p ? 'photo' : 'words'));
    U.assert(make(10, 'easy', [], 'both', some).every(q => some.includes(q.c) === !!q.p), 'where many have no photo, only those are asked in words');
    few += make(10, 'easy', [], 'both', most).filter(q => !most.includes(q.c)).length;
    U.assert(make(15, 'easy', [], 'clues', has).every(q => !('p' in q)) && make(5, 'easy').every(q => !('p' in q)), 'a game of clues has no photos');
    U.assert(swap(shown, 'easy', [], has, true).p === 1 && !('p' in swap(both, 'easy', [], has, false)), 'after a pause, a photo is replaced by a photo');
  }
  U.assert(few > 5 && few < 90, `where only four have no photo, they come now and then: ${few} times in 60 games`);
  U.assert(starts.every(n => n > 12), 'a game of both starts with a photo about half the time: ' + starts);
  U.assert(make(10, 'easy', has.slice(8), 'photos', has).slice(0, 8).every(q => has.slice(0, 8).includes(q.c)), 'photos this device hasn’t had come first');
  U.assert(make(5, 'easy', [], 'photos', ['Nobody']).every(q => !q.p) && make(5, 'easy', [], 'both', []).every(q => !q.p), 'without photos, every round is in words');
}

module.exports = {
  name: 'IPL HAWA: the cricketers and their photos, joining, one clue after the other, 3, 2, 1, 0 and -1 points, reloads, players who leave, made-up messages, and a game with photos',
  async run(browser, ctx) {
    checkCricketers(); await checkPicking(); await checkPhotos();
    await this.words(browser, ctx); await this.photos(browser, ctx);
  },
  async words(browser, ctx) {
    const errs = [], { TEAMS, find, what } = CRICKETERS;
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hawaUrl(ctx)); U.assert(await host.title() === 'IPL HAWA · Who What', 'the name is in the tab'); await host.click('.mode.on [data-a=mode]');
    const room = (await state(host)).room; U.assert(/^H[A-Z]{3}$/.test(room), 'IPL HAWA codes start with H: ' + room);
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone'), laptop = await U.newPage(browser, { viewport: { width: 1280, height: 720 } }, errs, 'laptop');
    // Keep every question message the laptop gets, to check at the end that none gave anything away early
    await laptop.addInitScript(() => { const o = JSON.parse; window.got = []; JSON.parse = (...a) => { const m = o(...a), q = m && (m.q || (m.m && m.m.q)); if (q) window.got.push(o(JSON.stringify(q))); return m; }; });
    const join = async (p, name) => { await p.waitForSelector('#pname'); await p.fill('#pname', name); await p.click('#namef [type=submit]'); U.assert(await U.until(async () => (await p.textContent('#stage')).includes('Waiting for the game to start')), name + ' gets in'); };
    await phone.goto(U.homeUrl(ctx)); await phone.fill('#room', room); await phone.click('#join button'); await join(phone, 'Asha <b>');
    await laptop.goto(U.hawaUrl(ctx, room)); await join(laptop, 'Ravi');
    const setup = await host.textContent('#stage'); U.assert(setup.includes('Time for each clue') && setup.includes('Guess the cricketer') && setup.includes(`up to ${CRICKETERS.UPTO}`) && setup.includes('not connected to the IPL, any team or any player'), 'the setup screen says what to do, how new the teams are, and that fans made this');
    U.assert((await host.textContent('[data-k=kind][aria-pressed=true]')) === 'Both' && await host.locator('.note [href="credits.html"]').count() === 1, 'a game has clues and photos, unless someone picks one of them'); await host.click('[data-a=set][data-k=kind][data-v=clues]');
    U.assert(await host.locator('.note [href="credits.html"]').count() === 0 && (await host.textContent('.panel:has(.opt) .note')).includes(`up to ${CRICKETERS.UPTO}`), 'a game of clues has no photos to give credit for');
    const level = () => host.textContent('.panel:has(.opt) .note'); U.assert((await level()).startsWith('Easy: the wrong names never played'), 'and what easy means'); await host.click('[data-a=set][data-k=level][data-v=tricky]'); U.assert((await level()).startsWith('Tricky: the wrong names all played'), 'and tricky');
    await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=set][data-k=secs][data-v="5"]');

    let s; const inView = (p, sel) => p.evaluate(x => [...document.querySelectorAll(x)].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), sel), narrow = p => p.evaluate(() => { const x = document.querySelector('#stage'); return x.scrollWidth <= x.clientWidth; });
    // what a page shows of the clues: the teams, and then the text of the other two
    const clues = p => p.evaluate(() => [...document.querySelectorAll('.clue')].map((c, i) => c.classList.contains('off') ? '' : i ? c.querySelector('p').textContent : [...c.querySelectorAll('.tm')].map(t => t.firstChild.textContent).join(' ')).join('|'));
    const shown = (q, clue) => { const x = find(q.c); return [path(x), what(x), x.fame].map((t, i) => i <= clue ? t : '').join('|'); };
    const open = async (i, on = [phone, laptop]) => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `round ${i + 1} should open`); const q = s.g.qs[i]; for (const p of on) await p.waitForFunction(n => { const b = document.querySelector('.pad button'); return b && b.textContent.endsWith(n) && document.querySelectorAll('.clue:not(.off)').length === 1; }, q.opts[0]); await U.sleep(550); return q; };
    const clue = async (n, why) => { U.assert(await U.until(async () => { s = await state(host); return s.g.clue === n; }, 70, 100), why); for (const p of [phone, laptop]) await p.waitForFunction(n => document.querySelectorAll('.clue:not(.off)').length === n + 1, n); };
    const votes = async p => Object.fromEntries(await p.evaluate(() => [...document.querySelectorAll('.votes>div')].map(d => [d.querySelector('h3').textContent, [...d.querySelectorAll('span')].map(x => x.textContent + (x.className ? ':' + x.className : '')).join()])));
    const ends = async why => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.ph === 'done'; }, 180, 100), why); await Promise.all([host, phone, laptop].filter(p => !p.isClosed()).map(p => p.waitForSelector('.ans'))); await U.sleep(600); };
    const next = async i => { await host.click('[data-a=next]'); return open(i); };
    const pts = () => s.players.map(p => p.pts).join(), heard = p => p.textContent('#aloud');
    await host.fill('#myname', 'Maya'); await host.click('#mename button'); await host.click('text=Start the game'); await phone.waitForSelector('#cnt');

    // 1: right with one, right with two and wrong with three clues. Nobody sees who was right before it's over
    let q = await open(0); const game = s.g.qs.map(x => x.c), t0 = s.g.at;
    for (const p of [host, phone, laptop]) {
      U.assert(await clues(p) === shown(q, 0) && (await p.locator('.clue.off p').allTextContents()).join() === 'What does he do?,Famous for?', 'at first only his teams are there: ' + await clues(p));
      U.assert((await p.locator('.pad button').allTextContents()).map(x => x.replace(/^\d/, '')).join() === q.opts.join() && (await p.textContent('.qh .tag')) === '★ 3 points', 'with four names to pick from, for 3 points');
      U.assert(await inView(p, '.clue, .pad button') && await narrow(p), 'all of it in sight');
      U.assert(await heard(p) === `Round 1. ${q.opts.slice(0, 3).join(', ')} or ${q.opts[3]}? His teams: ${find(q.c).teams.map(t => TEAMS[t][0]).join(', then ')}. 3 points.`, 'a screen reader reads out the names, and his teams in full: ' + await heard(p));
    }
    const upright = phone.viewportSize(); await phone.setViewportSize({ width: 750, height: 342 }); U.assert(await inView(phone, '.clue, .pad button') && await narrow(phone), 'also on a phone held sideways'); await phone.setViewportSize(upright);
    await laptop.keyboard.press(String(q.a + 1)); await laptop.waitForSelector('text=Locked in!'); U.assert(await laptop.locator('.pad button[disabled]').count() === 4 && await laptop.locator('.pad [aria-pressed=true]').count() === 1, 'one try in each round');
    await laptop.evaluate(a => send(a), wrong(q)); await host.waitForSelector('.said .in');
    await clue(1, 'what he does comes by itself'); U.assert(s.g.at === t0 && s.g.up - t0 >= 5000 && s.g.up - t0 < 5400, `after the 5 seconds that were picked: ${s.g.up - t0} ms`);
    for (const p of [host, phone, laptop]) U.assert(await clues(p) === shown(q, 1) && (await p.textContent('.qh .tag')) === '★ 2 points' && await heard(p) === `${what(find(q.c))}. 2 points.`, 'everyone sees what he does, for 2 points: ' + await heard(p));
    U.assert(await laptop.locator('.pad button[disabled]').count() === 4 && (await laptop.textContent('.verd')).startsWith('Locked in!'), 'a new clue doesn’t give another try');
    await U.sleep(200); await host.keyboard.press(String(q.a + 1)); await U.sleep(400);
    U.assert((await state(host)).g.ans.length === 2 && await host.locator('.said .in').count() === 2 && await host.locator('.said .ok, .said .no').count() === 0 && (await host.locator('.rank em').allTextContents()).join() === '0,0,0' && await host.locator('.pad [aria-pressed=true]').count() === 0, 'the game screen shows who has picked, not what, not who is right and no points yet');
    U.assert((await host.textContent('[data-a=skip]')) === 'Next clue', 'there is a button for who can’t wait'); await host.click('[data-a=skip]'); await clue(2, 'what he is famous for comes with the button');
    await host.evaluate(() => A.skip()); U.assert((await state(host)).g.ph === 'open' && (await host.textContent('[data-a=skip]')) === 'Show the answer', 'the second half of a double click doesn’t show the answer');
    U.assert(await clues(phone) === shown(q, 2) && (await phone.textContent('.qh .tag')) === '★ 1 point' && await phone.locator('.clue.off').count() === 0, 'now all three are there, for 1 point');
    await pick(phone, wrong(q)); await ends('the round is over as soon as everyone has picked'); U.assert(pts() === '-1,3,2' && Date.now() - t0 < 14000, 'the earlier, the more, and a wrong pick costs a point: ' + pts());
    for (const p of [host, phone, laptop]) {
      U.assert((await p.textContent('.ans')) === `It’s ${q.c}!` && await clues(p) === shown(q, 2) && await narrow(p), 'everyone sees his name, and all three clues');
      U.assert(JSON.stringify(await votes(p)) === JSON.stringify({ Right: 'Ravi+3:ok,Maya+2:ok', Wrong: 'Asha <b>−1:no' }), 'and who got what: ' + JSON.stringify(await votes(p)));
    }
    U.assert((await laptop.textContent('.verd.ok')) === 'You got it! +3 points' && (await phone.textContent('.verd.no')) === 'Not this time. −1 point' && (await phone.textContent('.ps')).startsWith('-1'), 'players hear how they did, and a phone can show less than zero');
    U.assert(await heard(phone) === `Not this time. −1 point. It’s ${q.c}. ${what(find(q.c))}. ${find(q.c).fame}.`, 'also with a screen reader: ' + await heard(phone));

    // 2: what counts is the clue that was on a player's own screen. A phone whose connection is down for a while and then reloads can't pick again
    q = await next(1); await phone.evaluate(() => { const r = PH.r, pub = r.pub; r.pub = () => {}; setTimeout(() => { r.pub = pub; }, 1500); });
    await laptop.evaluate(() => { const r = PH.r, pub = r.pub; r.pub = (...a) => setTimeout(() => pub.apply(r, a), 700); });       // a slow line
    await pick(laptop, q.a); await host.click('[data-a=skip]'); U.assert((await state(host)).g.ans.length === 0, 'the pick is still on its way when the next clue comes'); await U.until(async () => (await state(host)).g.ans.length === 1, 30, 100); s = await state(host); U.assert(s.g.ans[0].w === 3, 'and it’s still worth 3 points: ' + s.g.ans[0].w);
    await phone.waitForFunction(() => document.querySelectorAll('.clue:not(.off)').length === 2); await pick(phone, q.a); U.assert((await phone.textContent('.verd')).startsWith('Answer sent') || (await phone.textContent('.verd')).startsWith('Locked in'), 'the phone has picked');
    U.assert(await U.until(async () => (await state(host)).g.ans.length === 2, 40, 100) && (await state(host)).g.ans[1].w === 2, 'a pick gets through once the line is back');
    await phone.reload(); await phone.waitForSelector('.verd'); U.assert(await phone.locator('.pad button[disabled]').count() === 4, 'a reload doesn’t give another try');
    const from = s.g.at; await ends('time runs out for Maya'); U.assert(s.g.at - from >= 15000 && s.g.at - from < 16500, `after three times 5 seconds: ${s.g.at - from} ms`); U.assert(pts() === '1,6,2' && (await votes(host))['No pick'] === 'Maya' && (await host.textContent('.verd')).startsWith('No pick'), 'who doesn’t pick gets nothing and loses nothing: ' + pts());

    // 3: messages that aren't fair, then a reload of the game screen, which pauses the game and brings another cricketer
    q = await next(2);
    if (!ctx.broker) {
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'ans', dev: 'x', team: 0, k: s.g.id + ':' + s.g.n, a: q.a, ms: 1, id: 'x' } })); await U.sleep(300); ws.close(1000);
      U.assert((await state(host)).g.ans.length === 0, 'an answer from a device with no seat is ignored');
    }
    await host.reload(); await host.waitForSelector('[data-a=resume]');
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'ready' && s.g.hold; }, 20, 100) && !game.includes(s.g.qs[2].c) && pts() === '1,6,2', 'a reload pauses, keeps the scores and brings another cricketer');
    U.assert(await host.evaluate(() => G.showMs) === 7000, 'there are 7 seconds to look at an answer'); await host.click('[data-a=resume]'); q = await open(2);
    await pick(phone, wrong(q)); await pick(laptop, wrong(q)); await pick(host, wrong(q)); await ends('everyone is wrong'); U.assert(pts() === '0,5,1' && !('Right' in await votes(host)), 'everyone loses a point: ' + pts());

    // 4: the next round comes by itself. Someone who left isn't waited for
    U.assert(await U.until(async () => (await state(host)).g.i === 3, 90, 100), 'the next round comes by itself'); q = await open(3); await pick(laptop, q.a); await pick(host, q.a);
    U.assert(await U.until(async () => (await state(host)).g.ans.length === 2, 30, 100) && (await state(host)).g.ph === 'open', 'two of three have picked');
    const url = phone.url(); await phone.goto('about:blank'); if (ctx.broker) await host.evaluate(() => hostMsg('sys', { t: 'bye', dev: S.players[0].dev }));
    U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'done'; }, 60, 100) && pts() === '0,8,4', 'the round goes on without someone who left: ' + pts()); await phone.goto(url); await phone.waitForSelector('.ans');

    // 5: the button after the last clue, the end, and another game with other cricketers
    await U.sleep(600); q = await next(4); for (const n of [1, 2]) { await host.click('[data-a=skip]'); await clue(n, 'the button brings the next clue'); await U.sleep(550); } await host.click('[data-a=skip]'); await ends('after the last one it shows the answer'); U.assert(pts() === '0,8,4' && Object.keys(await votes(host)).join() === 'No pick', 'without points: ' + pts());
    const rounds = (await state(host)).g.qs.map(x => x.c); await host.click('[data-a=next]'); await host.waitForSelector('text=Play again'); await phone.waitForSelector('.win h1');
    // The next game may be started on anyone's device, so each of them must know what was in this one. The game screen has also had the one that was swapped
    const had = await Promise.all([host, phone, laptop].map(p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-hawa-seen') || '[]'))));
    U.assert(had[1].join() === rounds.join() && had[2].join() === rounds.join() && had[0].length === rounds.length + 1 && rounds.every(c => had[0].includes(c)), `every device remembers the cricketers: ${JSON.stringify(had)}`);
    U.assert(await phone.evaluate(rounds => G.make({ n: 10, level: 'easy' }, seen()).every(q => !rounds.includes(q.c)), rounds), 'so a game that a player starts next has others');
    const none = await phone.evaluate(() => { const n = seen().length; remember({ ph: 'open', o: CRICKETERS.ALL.slice(-4).map(c => c.name), a: 0 }); remember({ ph: 'done', o: ['<u>x</u>'], a: 0 }); return seen().length - n; }); U.assert(none === 0, 'a player’s device remembers nothing before the answer is out, and nothing that isn’t in the list');
    U.assert((await phone.textContent('.win h1')) === 'Ravi wins!' && (await host.locator('.rank.full small').allTextContents()).join() === '3 right,2 right,1 right' && (await host.locator('.rank.full em').allTextContents()).join() === '8,4,0', 'the final scores');
    const got = await laptop.evaluate(() => window.got), early = got.filter(x => x.ph !== 'done');
    U.assert(early.length > 5 && got.length > early.length && early.every(x => (x.ph !== 'ready' || (!('h' in x) && !('o' in x))) && !('a' in x) && !('win' in x) && !('c' in x) && x.ans.every(y => Object.keys(y).join() === 'i') && (!x.h || x.h.every((t, i) => !!t === i <= x.clue))), 'no clue before its time, no answer and nobody’s points before the round is over');
    await U.sleep(600); await host.click('[data-a=again]'); q = await open(0); U.assert(pts() === '0,0,0' && !s.g.qs.some(x => game.includes(x.c)), 'another game starts from zero, with cricketers this device hasn’t had');

    // Anyone with the room code can send made-up game state on a public relay. A player's page must show it as text, if at all
    const raw = await laptop.evaluate(() => {
      const x = '"><u>x</u>', st = (ph, h) => readState({ t: 'state', g: 'hawa', ts: Date.now(), v: 'play', set: {}, players: [{ n: x, c: x, s: -500, d: x }, { n: x }], q: { ph, k: x, o: [x, x, x, x], h, clue: 9, a: 1, ans: [{ i: 0, ok: 1, ms: x, w: x }] } }), d = document.createElement('div'), done = st('done', [x + ' MI constructor __proto__ toString CSK', x, x]);
      d.innerHTML = G.tag(st('open', [x, x, x])) + G.open(st('open', [x, x, x])) + G.done(done); return [d.querySelectorAll('u').length, [...d.querySelectorAll('.tm')].map(t => t.firstChild.textContent).join(' '), d.querySelector('.ans b').textContent === x, d.querySelectorAll('.clue p')[2].textContent === x, done.players[0].s, done.q.clue, readState({ t: 'state', g: 'hawa', ts: 1, v: 'play', players: [], q: { ph: 'open', h: 5 } }).q.h.join()];
    });
    U.assert(raw.join() === '0,MI CSK,true,true,-99,2,,,', 'text from the network is shown as text, and only real teams are: ' + raw);
    const fake = await laptop.evaluate(() => {
      const x = '"><u>x</u>', st = (ph, f, clue) => readState({ t: 'state', g: 'hawa', ts: Date.now(), v: 'play', set: { kind: x }, players: [{ n: 'A' }], q: { ph, k: 'k', o: [x, x, x, x], f, clue, a: 1, ans: [] } }), d = document.createElement('div'), face = Object.values(PHOTOS)[0];
      const bad = st('open', [x, '../../x', 'abcdef012g', 'abcdef0123'], 1), other = st('done', ['0123456789', '0123456789', '0123456789'], 2), real = st('done', face[0], 2);
      d.innerHTML = G.open(bad) + G.done(other) + G.done(real);
      return [bad.q.f.join(), bad.set.kind, readState({ t: 'state', g: 'hawa', ts: 1, v: 'play', players: [], q: { ph: 'open', f: 'abcdef0123' } }).q.f, d.querySelectorAll('u').length, d.querySelectorAll('.band').length, [...d.querySelectorAll('[src]')].map(i => i.getAttribute('src')).join(), [...d.querySelectorAll('.src')].map(a => a.href === face[1] && a.target === '_blank' && a.rel === 'noopener').join()];
    });
    U.assert(fake.join('|') === ',,|both||0|0|img/0123456789.webp,img/' + Object.values(PHOTOS)[0][0][2] + '.webp|true', 'made-up photos are dropped, and only a face from the list has a link to where it is from: ' + fake.join('|'));

    // A full room on a small laptop, with long names. The same on a television on which nobody plays: there the names are under the clues
    await host.setViewportSize({ width: 1366, height: 625 }); await host.evaluate(() => { openQ = nextQ = clueUp = () => {}; for (let i = S.players.length; i < 12; i++) addPlayer('Commander Waffle ' + i, { dev: 'full' + i }); });
    const show = ph => host.evaluate(ph => { const g = S.g, c = [...CRICKETERS.ALL].sort((x, y) => y.teams.length - x.teams.length || y.fame.length - x.fame.length)[0]; g.qs[g.i] = { c: c.name, opts: ['Muttiah Muralitharan', c.name, 'Vaibhav Sooryavanshi', 'Kieron Pollard'], a: 1 }; Object.assign(g, { ph, clue: 2, n: g.n + 1, at: Date.now(), ans: ph === 'open' ? [] : S.players.map((p, i) => ({ pid: p.pid, ms: 2000, ok: i % 2 === 0, w: i % 2 ? -1 : 2 })) }); render(); }, ph);
    const fits = async (sel, who) => U.assert(await U.until(async () => await U.hidden(host, sel) === 0, 20, 100), `${who} shows all of ${sel}`);
    await show('open'); await fits('.clue, .pad button, .ctrl .btn', 'with twelve players, the game screen on a small laptop'); await show('done'); await fits('.verd, .ans, .clue, #nxt, .ctrl .btn', 'with twelve players, the game screen on a small laptop');
    await host.setViewportSize({ width: 1920, height: 1080 }); await host.evaluate(() => { S.players.find(p => p.me).me = false; });
    await show('open'); U.assert(await host.locator('.pad button').count() === 0 && await host.locator('.pad span').count() === 4, 'a screen that nobody plays on only shows the names'); await fits('.clue, .pad span, .said, .ctrl .btn', 'a television'); await show('done'); await fits('.ans, .clue, .votes, #nxt, .ctrl .btn', 'a television');
    U.noErrors(errs); await Promise.all([host, phone, laptop].map(p => p.context().close()));
  },
  // A game with photos: his eyes, then his lips, then his face. A player's device gets each part when it comes, and nothing that says who he is
  async photos(browser, ctx) {
    const errs = [], pages = new Set(Object.values(PHOTOS).map(x => x[1]));
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host'), phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone');
    for (const p of [host, phone]) await p.context().route(/^https:\/\/(?!localhost|127\.)/, r => r.fulfill({ contentType: 'text/html', body: '<title>The page of the photo</title>' }));      // the pages the photos are from aren't visited
    await phone.addInitScript(() => { const o = JSON.parse; window.got = []; JSON.parse = (...a) => { const m = o(...a), q = m && (m.q || (m.m && m.m.q)); if (q) window.got.push(o(JSON.stringify(q))); return m; }; });
    await host.goto(U.hawaUrl(ctx)); await host.click('.mode.on [data-a=mode]'); const room = (await state(host)).room;
    await phone.goto(U.hawaUrl(ctx, room)); await phone.waitForSelector('#pname'); await phone.fill('#pname', 'Asha'); await phone.click('#namef [type=submit]');
    U.assert(await U.until(async () => (await phone.textContent('#stage')).includes('Waiting for the game to start')), 'Asha gets in');
    await host.click('[data-a=set][data-k=kind][data-v=photos]'); await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=set][data-k=secs][data-v="5"]');
    const note = await host.textContent('.panel:has(.opt) .note'); U.assert(!note.includes('Teams are up to') && note.includes('any player') && note.includes('Who took the photos'), 'the setup screen says that the players have nothing to do with this: ' + note);
    const [credits] = await Promise.all([host.context().waitForEvent('page'), host.click('.note [href="credits.html"]')]); await credits.waitForLoadState();
    U.assert(await credits.locator('li').count() === Object.keys(PHOTOS).length && !(await host.isVisible('#modal')), 'the photo credits open beside the game'); await credits.close();
    await host.fill('#myname', 'Maya'); await host.click('#mename button'); await host.click('text=Start the game'); await phone.waitForSelector('#cnt');

    let s; const both = [host, phone], heard = p => p.textContent('#aloud');
    // the parts that a page shows, and whether each picture has come
    const parts = p => p.evaluate(() => [...document.querySelectorAll('.clues.ph img')].map(i => (i.complete && i.naturalWidth > 0 ? '' : 'missing ') + i.getAttribute('src').slice(4, -5)).join());
    const open = async i => { U.assert(await U.until(async () => { s = await state(host); return s.g && s.g.i === i && s.g.ph === 'open'; }, 60, 100), `round ${i + 1} should open`); const q = s.g.qs[i]; for (const p of both) await p.waitForFunction(id => { const x = document.querySelector('.band img'); return x && x.getAttribute('src').includes(id) && x.complete && document.querySelector('.pad button'); }, PHOTOS[q.c][0][0]); await U.sleep(550); return q; };
    const clue = async n => { await host.click('[data-a=skip]'); U.assert(await U.until(async () => (await state(host)).g.clue === n, 30, 100), 'the button brings the next part'); for (const p of both) await p.waitForFunction(n => { const all = [...document.querySelectorAll('.clues.ph img')]; return all.length === (n === 2 ? 1 : n + 1) && !!document.querySelector('.whole') === (n === 2) && all.every(i => i.complete); }, n); await U.sleep(550); };
    let q = await open(0); U.assert(s.g.qs.length === 5 && s.g.qs.every(x => x.p === 1 && PHOTOS[x.c]), 'every round of this game has a photo'); const [eyes, lips, face] = PHOTOS[q.c][0];
    for (const p of both) {
      U.assert(await parts(p) === eyes && (await p.locator('.clue.off p').allTextContents()).join() === 'His lips?,His whole face?' && (await p.textContent('.qh .tag')) === '★ 3 points', 'at first only his eyes are there, for 3 points: ' + await parts(p));
      U.assert(await U.hidden(p, '.band img, .clue, .pad button') === 0 && await p.locator('.src').count() === 0 && await p.getAttribute('.band img', 'alt') === 'His eyes', 'all of it in sight, and nothing says who he is');
      U.assert(await heard(p) === `Round 1. ${q.opts.slice(0, 3).join(', ')} or ${q.opts[3]}? A photo of his eyes. 3 points.`, 'a screen reader says what is there: ' + await heard(p));
    }
    await clue(1); for (const p of both) U.assert(await parts(p) === eyes + ',' + lips && (await p.textContent('.qh .tag')) === '★ 2 points' && await heard(p) === 'His lips too. 2 points.' && await U.hidden(p, '.band img, .pad button') === 0, 'then his lips too, for 2 points: ' + await parts(p));
    await clue(2); for (const p of both) U.assert(await parts(p) === face && (await p.textContent('.qh .tag')) === '★ 1 point' && await heard(p) === 'His whole face. 1 point.' && await U.hidden(p, '.whole, .pad button') === 0 && await p.locator('.src').count() === 0, 'and at last his whole face, for 1 point, still without a way to look him up: ' + await parts(p));
    await pick(phone, q.a); await pick(host, wrong(q)); U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'done'; }, 40, 100) && s.players.map(p => p.pts).join() === '1,-1', 'right on his whole face is 1 point');
    for (const p of both) {
      await p.waitForSelector('.ans'); await p.waitForSelector('.whole .src');
      U.assert((await p.textContent('.ans')) === `It’s ${q.c}!` && await parts(p) === face && await p.getAttribute('.whole img', 'alt') === q.c && await U.hidden(p, '.ans, .whole, .whole .src') === 0, 'with the answer: his name and his face');
      const a = await p.evaluate(() => { const a = document.querySelector('.whole .src'), r = a.getBoundingClientRect(); return [a.href, a.target, a.rel, a.textContent, Math.min(r.width, r.height) >= 24, a.getAttribute('aria-label')].join('|'); });
      U.assert(a === `${PHOTOS[q.c][1]}|_blank|noopener|i|true|Where this photo is from`, 'and a small i on it that leads to where the photo is from: ' + a);
    }
    U.assert(await heard(phone) === `You got it! +1 point. It’s ${q.c}.`, 'also with a screen reader: ' + await heard(phone));
    const [from] = await Promise.all([phone.context().waitForEvent('page'), phone.tap('.whole .src')]); await from.waitForLoadState(); U.assert(from.url() === PHOTOS[q.c][1] && await from.title() === 'The page of the photo', 'a tap on it opens that page beside the game: ' + from.url()); await from.close();

    // the next round comes by itself. Then a reload of the game screen: the photo is replaced by another cricketer's photo
    const had = q.c; U.assert(await U.until(async () => (await state(host)).g.i === 1, 100, 100), 'the next round comes by itself'); q = await open(1); U.assert(await parts(phone) === PHOTOS[q.c][0][0] && q.c !== had, 'with the eyes of someone else');
    await host.reload(); await host.waitForSelector('[data-a=resume]'); U.assert(await U.until(async () => { s = await state(host); return s.g.ph === 'ready' && s.g.hold; }, 20, 100) && s.g.qs[1].p === 1 && s.g.qs[1].c !== q.c && s.set.kind === 'photos', 'a reload brings another photo'); await host.click('[data-a=resume]'); q = await open(1);
    // A game that was saved before there were photos has both. And a photo that has left the list since is asked in words
    const old = await host.evaluate(() => { const c = CRICKETERS.ALL.find(x => !PHOTOS[x.name]).name, q = { c, opts: [c, 'A', 'B', 'C'], a: 0, p: 1 }, d = JSON.parse(localStorage.getItem('who-what-hawa-v1')); delete d.set.kind; localStorage.setItem('who-what-hawa-v1', JSON.stringify(d)); return ['f' in G.show(q, 0), G.show(q, 0).h[0] !== '', 'f' in G.reveal(q), load().set.kind].join(); });
    U.assert(old === 'false,true,false,both', 'a game from before the photos goes on: ' + old);
    const got = await phone.evaluate(() => window.got), early = got.filter(x => x.ph !== 'done'), text = JSON.stringify(early);
    U.assert(early.length > 5 && got.length > early.length && early.every(x => !('a' in x) && !('c' in x) && !('p' in x) && !('h' in x) && (x.ph === 'ready' ? !('f' in x) && !('o' in x) : x.f.every((id, i) => !!id === i <= x.clue))), 'no part before its time, and no answer before the round is over');
    U.assert(![...pages].some(u => text.includes(u)) && !text.includes('wikimedia'), 'and never where a photo is from');
    U.noErrors(errs); await Promise.all(both.map(p => p.context().close()));
  }
};
