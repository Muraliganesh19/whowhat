// Local on own devices: the invite link works for other devices on the Wi-Fi. With the same-Wi-Fi server it finds the address by itself and
// nothing needs the internet. Any other local server, such as an editor's live preview, can't say its address, so there it can be typed.
const net = require('net');
const { devices } = require('playwright');
const U = require('./util');
const { startServer } = require('../lib');
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('who-what-math-v1')));
const PHONE = { ...devices['iPhone 13'] }, LAPTOP = { viewport: { width: 1366, height: 768 } };
const join = async (p, name) => { await p.waitForSelector('#pname'); await p.fill('#pname', name); await p.click('#namef [type=submit]'); U.assert(await U.until(async () => (await p.textContent('#stage')).includes('Waiting for the game to start')), name + ' gets in'); };
const names = async p => (await saved(p)).players.map(x => x.name).join();

// Stands between a phone and the server, and can go silent like a phone that walked out of the Wi-Fi: nothing arrives, and nobody is told.
async function radio(port) {
  const socks = new Set(), r = { off: false };
  const srv = net.createServer(a => {
    const b = net.connect(port, '127.0.0.1'); let dead = r.off;
    const pass = to => d => { if (r.off) dead = true; if (!dead) to.write(d); };
    a.on('data', pass(b)); b.on('data', pass(a)); for (const [x, y] of [[a, b], [b, a]]) { socks.add(x); x.on('error', () => {}); x.on('close', () => { socks.delete(x); if (!dead) y.destroy(); }); }
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  r.port = srv.address().port; r.close = () => { socks.forEach(s => s.destroy()); return new Promise(ok => srv.close(ok)); }; return r;
}

// The server stops in the middle of a game, as with Ctrl+C or a computer that falls asleep, and starts again: the game waits for it, and so do the players
async function stopped(browser, errs, name, dir) {
  const { start } = await import('../../lan/server.mjs'), port = await U.freePort(), at = `http://localhost:${port}/${dir}/`, say = m => `${name}: ${m}`; let srv = await start({ port });
  try {
    const p = await U.newPage(browser, LAPTOP, errs, name + ' game screen'), q = await U.newPage(browser, PHONE, errs, name + ' phone'), stage = x => x.textContent('#stage');
    await p.goto(at); await p.click('.mode.lo [data-a=mode][data-m=wifi]'); await U.choose(p); if (await p.isVisible('[data-a=setn][data-n=solo]')) await p.click('[data-a=setn][data-n=solo]');
    await q.goto(`${at}?room=${(await p.textContent('.jb .code')).trim()}`); await q.waitForSelector('#pname'); await q.fill('#pname', 'Asha'); await q.click('#stage form [type=submit]'); await p.click('[data-a=start]'); await p.waitForSelector('#b-hold:visible');
    U.assert(await U.until(async () => !/Waiting for the game to start/.test(await stage(q)), 50, 100), say('the player is in the game'));
    await srv.close(); srv = null;
    U.assert(await U.until(() => p.isVisible('.held'), 80, 100) && (await p.textContent('.held')).includes('Connection lost'), say('the game waits when the server stops'));
    await p.click('.held [data-a=hold]'); U.assert(!await p.isVisible('.held'), say('someone who plays alone can go on')); await p.click('#b-hold'); U.assert((await p.textContent('.held')).includes('Paused'), say('and pause by hand'));
    srv = await start({ port }); U.assert(await U.until(async () => await q.isHidden('#plost'), 100, 100), say('the player is back')); await U.sleep(3500); U.assert(await p.isVisible('.held'), say('a pause by hand stays until someone ends it')); await p.click('#b-hold');
    await srv.close(); srv = null; U.assert(await U.until(() => p.isVisible('.held'), 80, 100), say('the server stops again'));
    await p.click('[data-a=home]'); await p.click('#modal [data-a=leave]'); await U.sleep(500); await p.click('[data-a=resume]'); U.assert(await U.until(() => p.isVisible('.held'), 30, 100) && (await p.textContent('.held')).includes('Connection lost'), say('someone who leaves and continues meanwhile finds it waiting too'));
    srv = await start({ port }); U.assert(await U.until(async () => !await p.isVisible('.held'), 150, 100), say('the game goes on by itself when the server is back'));
    U.assert(await U.until(async () => !/The game is paused/.test(await stage(q)) && await q.isHidden('#plost'), 100, 100), say('and the player with it: ' + (await stage(q)).slice(0, 200)));
    await p.context().close(); await q.context().close();
  } finally { if (srv) await srv.close(); }
}

// An address typed on another day, and nothing answers there any more. Someone is typing the new one while the page finds that out, and also while
// it finds out how to reach players. The clock stands still, so here the test says when each of the two is settled, and tries both orders.
async function oldAddress(browser, ctx, errs, pick, first) {
  const p = await U.newPage(browser, LAPTOP, errs, 'an old address'), typed = () => p.inputValue('#wifi-a', { timeout: 2000 }).catch(() => 'nothing, the form is gone'); let gone = false, fail, all = '192'; const failing = new Promise(ok => { fail = ok; });
  await p.goto(U.mathUrl(ctx)); await p.evaluate(() => localStorage.setItem('who-what-wifi', '10.255.255.2')); await p.goto('about:blank');
  await p.route('http://10.255.255.2:**', async r => { await failing; await r.abort().catch(() => {}); gone = true; });
  await p.clock.install({ time: 1000 }); await p.clock.pauseAt(2000); await pick(p, U.mathUrl(ctx)); await p.click('.wifih summary'); await p.fill('#wifi-a', '192');
  const connected = () => p.evaluate(() => CF !== null), settle = { address: async () => { fail(); U.assert(await U.until(() => gone, 50, 50), 'the page tries the old address'); }, connection: async () => { await p.clock.runFor(300); U.assert(await U.until(connected, 50, 50), 'the page is connected'); } };
  U.assert(!gone && !await connected(), 'nothing is settled yet');
  for (const [k, more, away] of [[first, '.16'], [first === 'address' ? 'connection' : 'address', '8.1', true]]) {
    if (away) await p.locator('#wifi-a').blur();      // they look the rest up in another window
    await settle[k](); await U.sleep(100); U.assert(await typed() === all, `what someone has typed stays when the ${k} is settled (${first} first): ${await typed()}`);
    if (away) { await p.focus('#wifi-a'); await p.keyboard.press('End'); } await p.keyboard.type(more); all += more; U.assert(await typed() === all, `and they can go on typing: ${await typed()}`);
  }
  U.assert(await p.locator('.qr svg').count() === 0, 'an old address that nothing answers at is dropped'); await p.context().close();
}

async function together(browser, ctx, errs) {     // everyone on one Wi-Fi
  const { addresses } = await import('../../lan/address.mjs'), ip = ((await addresses())[0] || {}).ip;
  if (!ip) { console.log('      (this computer is on no network, so there is no address to test with)'); return; }
  const port = new URL(ctx.base).port, away = [];
  const local = h => h === ip || h === 'localhost' || h.startsWith('127.');
  const page = async (opts, label) => { const p = await U.newPage(browser, opts, errs, label); await p.context().route(u => !local(u.hostname), r => { away.push(r.request().url()); r.abort(); }); await p.context().routeWebSocket(u => !local(u.hostname), w => { away.push(w.url()); w.close(); }); return p; };
  const pick = async (p, url) => { await p.goto(url); await p.click('.mode.lo [data-a=mode][data-m=wifi]'); await U.choose(p); await p.waitForSelector('.jb'); };
  const host = await page(LAPTOP, 'host'); await pick(host, U.mathUrl(ctx)); const room = (await saved(host)).room;

  if (ctx.kind !== 'lan') {                    // the page can't know the address of the computer it's on
    await host.waitForSelector('.wifif'); U.assert(await host.locator('.qr svg').count() === 0, 'it asks for the address, and shows no code that can’t work');
    await host.fill('#wifi-a', '192.16'); await host.click('[data-a=set][data-k=n]:not([aria-pressed=true])'); U.assert(await host.inputValue('#wifi-a') === '192.16', 'someone who changes a setting before sending it finds what they typed');
    const type = async v => { await host.fill('#wifi-a', v); await host.click('.wifif [type=submit]'); };
    const says = t => U.until(async () => (await host.textContent('#toast')).includes(t), 40, 100);
    await type('127.0.0.1'); U.assert(await says('isn’t a Wi-Fi address'), 'an address that only means this computer is refused');
    await type('http://' + ip + ':1/x'); await U.sleep(100);
    if (ctx.kind === 'cf') { U.assert(await says('Nothing answers at ' + ip), 'wrangler only answers this computer, and the page notices'); return U.noErrors(errs); }
    U.assert(await says('The link is ready'), 'the right one makes the link');
    for (const first of ['address', 'connection']) await oldAddress(browser, ctx, errs, pick, first);
  }
  await host.waitForSelector('.qr svg'); U.assert((await host.textContent('.jb .url')).startsWith(`${ip}:${port}`), 'the address to type on a phone: ' + await host.textContent('.jb .url'));
  const link = await host.evaluate(r => joinLink(r), room); U.assert(link.startsWith(`http://${ip}:${port}/math/`) && link.includes('room=' + room), 'the link in the QR code: ' + link);

  // One player scans the code, one types the address and the room code, and a third opens the link in a second tab of the same browser
  const phone = await page(PHONE, 'phone'), other = await page(PHONE, 'other'); await phone.goto(link); await phone.waitForSelector('#pname');
  await host.click('#b-ph'); await host.click('#modal .wifih summary'); await host.fill('#modal #wifi-a', '192.16'); await join(phone, 'Asha'); await U.until(async () => await names(host) === 'Asha', 20, 100); await host.keyboard.type('8.1');
  U.assert(await host.inputValue('#modal #wifi-a') === '192.168.1' && await host.evaluate(() => !!document.activeElement.closest('#modal')), 'a player who joins doesn’t disturb what someone is typing: ' + await host.inputValue('#modal #wifi-a')); await host.click('[data-a=closem]');
  await other.goto(`http://${ip}:${port}/${ctx.broker ? new URL(link).search.replace(/room=\w+&/, '') : ''}`); await other.fill('#room', room); await other.click('#join button'); await join(other, 'Ravi');
  const tab = await other.context().newPage(); await tab.goto(link); await join(tab, 'Mei');
  U.assert(await U.until(async () => await names(host) === 'Asha,Ravi,Mei', 20, 100), 'three devices, three players: ' + await names(host));
  await tab.reload(); U.assert(await U.until(async () => (await tab.textContent('.phd')).includes('Mei'), 20, 200), 'a reload keeps the seat'); U.assert(await names(host) === 'Asha,Ravi,Mei', 'and nobody is added');

  // It plays like an online game
  await host.click('[data-a=set][data-k=n][data-v="5"]'); await host.click('[data-a=start]');
  let s; U.assert(await U.until(async () => { s = await saved(host); return s.g && s.g.ph === 'open'; }, 60, 100), 'the first sum opens');
  await phone.waitForSelector('.pad button:not([disabled])'); for (const d of String(s.g.qs[0].a)) await phone.click(`.pad [data-d="${d}"]`); await phone.click('.pad [data-d=go]');
  U.assert(await U.until(async () => (await saved(host)).players[0].pts === 1, 30, 100), 'a right answer from a phone scores');
  await other.waitForSelector('.why'); U.assert(!away.length, 'nothing was fetched from the internet: ' + away[0]);

  // A phone out of reach of the Wi-Fi says so, and gets its seat back
  if (ctx.kind === 'lan') {
    const air = await radio(port), far = await page(PHONE, 'far'); await far.goto(`http://127.0.0.1:${air.port}/math/?room=${room}`); await far.waitForSelector('#pname'); await far.fill('#pname', 'Zoe'); await far.click('#namef [type=submit]');
    const lost = () => far.evaluate(() => { const e = document.querySelector('#plost'); return !!e && !e.hidden; }); await far.waitForSelector('#plost', { state: 'attached' }); U.assert(!await lost(), 'connected');
    air.off = true; U.assert(await U.until(lost, 60, 200), 'the phone says that the connection is lost, within 12 seconds');
    air.off = false; U.assert(await U.until(async () => !await lost(), 60, 200), 'and is back within 12 seconds'); U.assert(await names(host) === 'Asha,Ravi,Mei,Zoe' && (await far.textContent('.phd')).includes('Zoe'), 'in its own seat: ' + await names(host));
    await far.context().close(); await air.close();
  }

  // The server's guess can be wrong. An address that someone typed goes first from then on, in every game, for as long as it answers
  if (ctx.kind === 'lan') {
    const w = await U.newPage(browser, LAPTOP, errs, 'wrong guess'), tv = await U.newPage(browser, LAPTOP, errs, 'game on another device'), says = lan => r => r.fulfill({ json: { ok: true, rooms: true, lan } });
    const link = async (want, why) => U.assert(await U.until(async () => (await w.textContent('.jb .url')).startsWith(want + ':'), 80, 100), `${why}: ${await w.textContent('.jb .url')}`);
    await w.route('**/api/health', says(['http://10.255.255.1:' + port])); await pick(w, U.mathUrl(ctx)); await link('10.255.255.1', 'the server’s guess'); await U.until(async () => (await w.textContent('.netst')).startsWith('Connected'), 30, 100);
    await w.click('.wifih summary'); await w.fill('#wifi-a', ip); await w.click('.wifif [type=submit]'); await link(ip, 'the typed address');
    await pick(w, U.hostUrl(ctx)); await link(ip, 'the typed address in another game');
    await w.evaluate(() => localStorage.setItem('who-what-wifi', '10.255.255.2')); await pick(w, U.hostUrl(ctx)); await link('10.255.255.1', 'an old address that nothing answers at');
    await tv.route('**/api/health', says([])); await pick(tv, `http://${ip}:${port}/math/`); U.assert(await U.until(async () => (await tv.textContent('.netst')).includes('on your Wi-Fi'), 30, 100), 'a game on a tablet knows that the server is elsewhere: ' + await tv.textContent('.netst'));
    await w.context().close(); await tv.context().close();
  }

  // The page can also come from a server that only has the files, with the same-Wi-Fi server running next to it
  if (ctx.kind === 'lan') {
    const { start } = await import('../../lan/server.mjs'); let lan = null;
    try { lan = await start({ port: 4263 }); } catch (e) { if (e.code !== 'EADDRINUSE') throw e; console.log('      (port 4263 is in use, so the live preview part was skipped)'); }
    if (lan) {
      const files = await startServer(0);
      try {
        const p = await page(LAPTOP, 'live preview'); await pick(p, `http://127.0.0.1:${files.port}/math/index.html`); await p.waitForSelector('.qr svg');
        const l2 = await p.evaluate(r => joinLink(r), (await saved(p)).room); U.assert(l2.startsWith(`http://${ip}:4263/math/?room=`), 'the link goes to the same-Wi-Fi server: ' + l2);
        const q = await page(PHONE, 'phone 2'); await q.goto(l2); await join(q, 'Leo'); U.assert(await U.until(async () => await names(p) === 'Leo', 20, 100), 'and both are in one room');
        await p.context().close(); await q.context().close();
      } finally { await files.close(); await lan.close(); }
    }
  }
}

module.exports = {
  name: 'Own devices on the same Wi-Fi: the link, the address, playing without the internet, two tabs, a lost connection, a server that stops, a live preview',
  async run(browser, ctx) {
    const errs = [];
    await Promise.all([together(browser, ctx, errs), ...(ctx.kind === 'lan' ? [stopped(browser, errs, 'Math Battle', 'math'), stopped(browser, errs, 'Fact or Fake', 'fact'), stopped(browser, errs, 'Who Da Contri?', 'contri'), stopped(browser, errs, 'IPL HAWA', 'hawa'), stopped(browser, errs, 'Cinephile', 'cinephile')] : [])]);
    U.noErrors(errs);
  }
};
