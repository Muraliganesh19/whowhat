const sleep = ms => new Promise(r => setTimeout(r, ms));
const hostUrl = ctx => `${ctx.base}?broker=${encodeURIComponent(ctx.broker)}`;
const playerUrl = (ctx, room) => `${ctx.base}?room=${room}&broker=${encodeURIComponent(ctx.broker)}`;
// The host's saved game. The storage key predates the rename and is kept so saved games still load.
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
module.exports = { sleep, hostUrl, playerUrl, state, assert, newPage, setClock, roomOf, until, noErrors };
