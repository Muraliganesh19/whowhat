const sleep = ms => new Promise(r => setTimeout(r, ms));
// Trivia Night lives in site/trivia/, Math Battle in site/math/, Fact or Fake in site/fact/ and Who Da Contri? in site/contri/; the platform home is site/index.html.
// ctx.broker is set when testing against the local MQTT relays, and null when testing the Cloudflare room server.
const bq = (ctx, sep) => ctx.broker ? `${sep}broker=${encodeURIComponent(ctx.broker)}` : '';
const homeUrl = ctx => `${ctx.base}${bq(ctx, '?')}`;
const hostUrl = ctx => `${ctx.base}trivia/${bq(ctx, '?')}`;
const quickUrl = game => (ctx, room) => `${ctx.base}${game}/${room ? `?room=${room}` : ''}${bq(ctx, room ? '&' : '?')}`;
const mathUrl = quickUrl('math'), factUrl = quickUrl('fact'), contriUrl = quickUrl('contri');
const playerUrl = (ctx, room) => `${ctx.base}trivia/?room=${room}${bq(ctx, '&')}`;
// The saved game, on the screen that runs it (the tests call that page "host"). The storage key predates the rename and is kept so saved games still load.
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('marvel-trivia-night-v1')));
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
// Trivia Night runs itself, so there is no way to jump ahead in it. This edits the saved game, then reloads and continues it.
async function jump(page, view, set = {}) {
  await page.evaluate(([view, set]) => {
    const k = 'marvel-trivia-night-v1', s = JSON.parse(localStorage.getItem(k)), order = ['r1', 'r2', 'r3', 'r4'];
    for (const r of order.slice(0, order.indexOf(view))) Object.assign(s.q[r], { ph: 'end', buzz: null, opts: null, tried: [] });
    s.view = view; Object.assign(s.set, set); localStorage.setItem(k, JSON.stringify(s));
    Storage.prototype.setItem = () => {};            // the running game must not save over this before the reload
  }, [view, set]);
  await page.reload(); await page.click('[data-a=resume]'); await sleep(200);
}
// Where a choice is among the ones on screen, or with not: true, the first untried choice that isn't it.
async function choice(page, text, not) {
  const s = await state(page), r = s.q[s.view], i = r.opts.findIndex((o, k) => not ? o !== text && !r.tried.includes(k) : o === text);
  assert(i >= 0, `${text} should be one of ${r.opts}`); return i;
}
const freePort = () => new Promise(ok => { const s = require('net').createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
// How many of these can't be seen whole: they reach out of the window, or something lies on top of them. In a list of selectors, each one that finds nothing counts as one.
const hidden = (page, sels) => page.evaluate(sels => sels.map(sel => {
  const all = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length);
  return all.length ? all.filter(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2; return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || ![r.top + 5, r.top + r.height / 2, r.bottom - 5].every(y => e.contains(document.elementFromPoint(x, y))); }).length : 1;
}).reduce((x, y) => x + y), sels.split(', '));
module.exports = { hidden, freePort, sleep, jump, choice, homeUrl, hostUrl, playerUrl, mathUrl, factUrl, contriUrl, state, assert, newPage, setClock, roomOf, until, noErrors };
