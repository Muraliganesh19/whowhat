const sleep = ms => new Promise(r => setTimeout(r, ms));
// Cinephile lives in site/cinephile/, Math Battle in site/math/, Fact or Fake in site/fact/, Who Da Contri? in site/contri/ and IPL HAWA in site/hawa/; the platform home is site/index.html.
// ctx.broker is set when testing against the local MQTT relays, and null when testing the Cloudflare room server.
const bq = (ctx, sep) => ctx.broker ? `${sep}broker=${encodeURIComponent(ctx.broker)}` : '';
const homeUrl = ctx => `${ctx.base}${bq(ctx, '?')}`;
const hostUrl = ctx => `${ctx.base}cinephile/${bq(ctx, '?')}`;
const quickUrl = game => (ctx, room) => `${ctx.base}${game}/${room ? `?room=${room}` : ''}${bq(ctx, room ? '&' : '?')}`;
const mathUrl = quickUrl('math'), factUrl = quickUrl('fact'), contriUrl = quickUrl('contri'), hawaUrl = quickUrl('hawa');
const playerUrl = (ctx, room) => `${ctx.base}cinephile/?room=${room}${bq(ctx, '&')}`;
// Cinephile's saved game, on the screen that runs it (the tests call that page "host").
const KEY = 'who-what-cinephile-v1';
const state = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
function assert(ok, msg) { if (!ok) throw new Error(msg); }
async function newPage(browser, opts, errs, label) {
  const p = await (await browser.newContext(opts)).newPage();
  p.on('pageerror', e => errs.push(`${label}: ${e.message}`));
  return p;
}
async function setClock(page, key, secs) { await page.fill(`#set-${key}`, String(secs)); await page.dispatchEvent(`#set-${key}`, 'change'); }
const roomOf = async page => (await page.textContent('#b-ph')).split('· ')[1].trim();
async function until(fn, tries = 40, wait = 300) { for (let i = 0; i < tries; i++) { if (await fn()) return true; await sleep(wait); } return false; }
function noErrors(errs) { assert(!errs.length, 'page errors: ' + errs.join(' | ')); }
const ROUNDS = ['movie', 'star', 'dialogue'];
// Cinephile asks two things before its setup screen: what to guess, and which genre. The other games open theirs right away, and there this does nothing.
async function choose(page, fmts = ROUNDS, genre = 'marvel') {
  await page.waitForSelector('.poster .modeb'); if (!await page.isVisible('.fmt')) return;
  for (const f of ROUNDS) if ((await page.getAttribute(`.fmt[data-f=${f}]`, 'aria-pressed') === 'true') !== fmts.includes(f)) await page.click(`.fmt[data-f=${f}]`);
  await page.click('.gobar [data-a=step][data-n="2"]'); await page.click(`.gt[data-g=${genre}]`); await page.waitForSelector('#set-a');
}
// Cinephile runs itself, so there is no way to jump ahead in it. This edits the saved game, then reloads and continues it with the first question of a
// round. set: other clocks. bonus: [true, false] makes the first question one with a bonus pick, and the second one without. i: another question. st: a star with
// so many of its clues up, and the buzzers open.
async function jump(page, view, { set = {}, bonus = [], i = 0, st = 0 } = {}) {
  await page.evaluate(([k, view, set, bonus, i, st]) => {
    const s = JSON.parse(localStorage.getItem(k)), pool = CINE.GENRES.find(g => g.id === s.genre)[view], r = s.q[view];
    for (const f of s.fmts.slice(0, s.fmts.indexOf(view))) Object.assign(s.q[f], { ph: 'end', buzz: null, opts: null, tried: [] });
    bonus.forEach((want, a) => {
      const fits = id => !!pool[id].ask === want; let b = r.ids.findIndex((id, x) => x >= a && fits(id));
      if (b < 0) { b = r.ids.length - 1; r.ids[b] = pool.findIndex((q, id) => fits(id) && !r.ids.includes(id)); }      // this game has none, but the genre does
      [r.ids[a], r.ids[b]] = [r.ids[b], r.ids[a]];
    });
    s.view = view; Object.assign(s.set, set); if (i) Object.assign(r, { i, ph: 'ready' }); if (st) Object.assign(r, { ph: 'open', st }); localStorage.setItem(k, JSON.stringify(s));
    Storage.prototype.setItem = () => {};            // the running game must not save over this before the reload
  }, [KEY, view, set, bonus, i, st]);
  await page.reload(); await page.click('[data-a=resume]'); await sleep(200);
}
// The question that is on now, with its answer. Only the screen that runs the game has it.
const question = page => page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)), r = s.q[s.view]; return CINE.GENRES.find(g => g.id === s.genre)[s.view][r.ids[r.i]]; }, KEY);
// Where the right choice is among the ones on screen, or with wrong: true, the first wrong one that nobody has tried yet.
async function choice(page, wrong) {
  const s = await state(page), r = s.q[s.view], q = await question(page), right = r.ph === 'bonus' ? q.ba : q.pick;
  const i = r.opts ? r.opts.findIndex((o, k) => wrong ? o !== right && !r.tried.includes(k) : o === right) : -1;
  assert(i >= 0, `there should be ${wrong ? 'a wrong choice' : right} among ${r.opts}`); return i;
}
const freePort = () => new Promise(ok => { const s = require('net').createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
// How many of these can't be seen whole: they reach out of the window, or something lies on top of them. In a list of selectors, each one that finds nothing counts as one.
const hidden = (page, sels) => page.evaluate(sels => sels.map(sel => {
  const all = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length);
  return all.length ? all.filter(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2; return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || ![r.top + 5, r.top + r.height / 2, r.bottom - 5].every(y => e.contains(document.elementFromPoint(x, y))); }).length : 1;
}).reduce((x, y) => x + y), sels.split(', '));
module.exports = { KEY, hidden, freePort, sleep, choose, jump, question, choice, homeUrl, hostUrl, playerUrl, mathUrl, factUrl, contriUrl, hawaUrl, state, assert, newPage, setClock, roomOf, until, noErrors };
