// Every playable game goes the same way: a welcome screen in pictures, then Online, Local on one screen or Local on own devices, then its setup
// screen, the game with Pause and Invite in the top bar, and the final scores. So this only looks at what people see, never at a game's own state.
const { devices } = require('playwright');
const U = require('./util');
const LAPTOP = { viewport: { width: 1366, height: 768 } };

async function start(browser, name, url) {       // the welcome screen, and the three ways to play
  const errs = [], say = m => `${name}: ${m}`, p = await U.newPage(browser, LAPTOP, errs, name);
  await p.goto(url()); await p.waitForSelector('.home');
  U.assert(await p.locator('.slide .sc').count() >= 3, say('the welcome screen shows how it plays in pictures'));
  U.assert(await p.isVisible('.mode.on') && await p.isVisible('.mode.lo'), say('Online and Local are there'));
  const box = await p.locator('.home').boundingBox();
  U.assert(box.y + box.height <= 768 + 40, say(`the welcome screen fits a laptop: ${JSON.stringify(box)}`));
  U.assert(await p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollWidth <= s.clientWidth; }), say('nothing sticks out sideways'));
  const at = () => p.evaluate(() => { const r = document.querySelector('#reel'); return Math.round(r.scrollLeft / r.clientWidth); });
  await p.keyboard.press('ArrowRight'); U.assert(await U.until(async () => await at() === 1, 20, 100), say('the arrow keys move the pictures'));
  await p.click('[data-a=reel][data-d="-1"]'); U.assert(await U.until(async () => await at() === 0, 20, 100), say('and so do the buttons'));

  await p.click('.mode.on [data-a=joinin]'); await p.fill('.mode.on .mjoin input', 'ab'); await p.keyboard.press('Enter'); await U.sleep(150);
  U.assert((await p.textContent('#toast')).includes('4 letters'), say('a short room code is refused')); await p.keyboard.press('Escape');
  U.assert(await p.isVisible('.mode.on [data-a=mode]') && await p.evaluate(() => document.activeElement.dataset.a) === 'joinin', say('Escape goes back to Start and Join'));

  const pick = async (tile, mode) => { await p.click(`.mode.${tile} [data-a=mode][data-m=${mode}]`); await U.choose(p); return (await p.textContent('.modeb')).replace('Change', ''); };
  U.assert(await pick('on', 'online') === 'Online game', say('Start on the Online tile opens the setup of an online game'));
  U.assert(await p.isVisible('.jb .code'), say('with the room code to invite players'));
  await p.click('.modeb [data-a=home]'); U.assert(await p.isVisible('.mode.lo'), say('Change goes back to the welcome screen'));
  U.assert((await pick('lo', 'wifi')).includes('own devices'), say('Local can be everyone’s own devices'));
  U.assert(await p.isVisible('.jb .code'), say('which invites players like an online game'));
  await p.reload(); await p.waitForSelector('.home'); U.assert(!await p.isVisible('[data-a=resume]'), say('a game that hasn’t begun is not offered again'));
  U.assert((await pick('lo', 'local')).includes('one screen'), say('Local can be one screen'));
  U.assert(!await p.isVisible('.jb'), say('which needs no invite'));

  // one screen needs nobody to join, so it can start right away. Space pauses
  await p.click('[data-a=start]'); await p.waitForSelector('#b-hold:visible');
  await p.click('#b-snd'); await p.click('#b-snd');      // a clicked button doesn't keep the keyboard
  await p.keyboard.press('Space'); U.assert(await p.isVisible('.held') && await p.textContent('#b-hold') === 'Resume' && await p.textContent('#b-snd') === 'Sound on', say('Space pauses'));
  await p.keyboard.press('Space'); U.assert(!await p.isVisible('.held') && await p.textContent('#b-hold') === 'Pause', say('and goes on'));
  const taken = await p.evaluate(() => ["'", '/', 'x'].filter(key => !document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))).length);
  U.assert(taken === 3, say('no key opens the search box of Firefox in the middle of a game'));

  // the welcome screen again, now with a game to go on with, in a small laptop's window
  await p.setViewportSize({ width: 1366, height: 625 }); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForSelector('[data-a=resume]');      // the pictures stand still
  const cut = await p.evaluate(() => { const s = document.querySelector('#stage'); return [s.scrollHeight - s.clientHeight, ...[...document.querySelectorAll('.slide .sc')].map(c => { const b = c.getBoundingClientRect();
    return Math.max(0, ...[...c.children].map(e => e.getBoundingClientRect()).flatMap(r => [b.top - r.top, r.bottom - b.bottom])); })].map(Math.round); });
  U.assert(cut.length > 3 && cut.every(x => x < 5), say(`nothing to scroll there, and none of the pictures is cut off: ${cut}`));
  await p.setViewportSize({ width: 360, height: 640 }); await U.sleep(100);      // on a phone they are a lot smaller
  const off = await p.evaluate(() => [...document.querySelectorAll('.slide .sc *')].filter(e => {
    if (!e.clientWidth || e.closest('svg,.cnt,.bb') || e.matches('.tvs')) return false;              // the number that runs through its window, and the burst that peeks out of the television
    const f = e.parentElement.closest('.phs,.tvs'), b = f && f.getBoundingClientRect(), r = e.getBoundingClientRect();
    return e.scrollWidth > e.clientWidth + 2 || (f && (r.right > b.right + 2 || r.bottom > b.bottom + 2));
  }).map(e => `${e.className} "${e.textContent.trim().slice(0, 20)}"`));
  U.assert(!off.length, say('and on a phone, every word and key in them still fits: ' + off));
  U.noErrors(errs); await p.context().close();
}

async function fits(browser, name, url) {        // everything needed to invite people is in sight in a laptop's window, also with the browser's own bars. The Start bar lies along the bottom and covers none of it
  await Promise.all(['wifi', 'online'].map(async mode => {
    const errs = [], say = m => `${name}, ${mode}: ${m}`, p = await U.newPage(browser, LAPTOP, errs, name + ' setup');
    await p.goto(url()); await p.click(`[data-a=mode][data-m=${mode}]`); await U.choose(p); await p.waitForSelector('.jb .code');
    await p.waitForFunction(() => CF !== null);      // the page draws the invite again when it knows how to reach players
    await p.evaluate(() => { typedHost = '192.168.1.20'; typedOk = true; joinBoxes(); }); await p.waitForSelector('.jb .qr svg');      // as it looks once the computer's address is known
    if (mode === 'online') await p.evaluate(() => { document.querySelector('.jb .url').textContent = 'who-what.some-name.workers.dev/cinephile/index.html?room=ABCD'; });      // and with a link as long as a real one
    for (const [width, height] of [[1366, 625], [1366, 768], [1280, 640], [1024, 690]]) {
      await p.setViewportSize({ width, height }); const out = []; for (const s of ['.qr', '.code', '.url', '[data-a=copylink]']) if (await U.hidden(p, '#stage .jb ' + s)) out.push(s);
      U.assert(!out.length, say(`the whole invite is in sight at ${width}x${height}, not without ${out}`));
      const bar = await p.locator('.gobar').boundingBox(); U.assert(Math.abs(bar.y + bar.height - height) < 1.5, say(`the Start bar lies along the bottom at ${width}x${height}: ${JSON.stringify(bar)}`));
      U.assert(await p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollWidth <= s.clientWidth; }), say(`nothing sticks out sideways at ${width}x${height}`));
    }
    U.noErrors(errs); await p.context().close();
  }));
}

async function play(browser, name, url) {        // a game online with one player: from the invite to another game
  const errs = [], say = m => `${name}: ${m}`, p = await U.newPage(browser, LAPTOP, errs, name + ' game screen'), phone = await U.newPage(browser, devices['iPhone 13'], errs, name + ' phone');
  const reads = async (q, re, why) => U.assert(await U.until(async () => re.test(await q.textContent('#stage')), 60, 100), say(`${why}: ${(await q.textContent('#stage')).replace(/\s+/g, ' ').slice(0, 120)}`));
  await p.goto(url()); await p.click('.mode.on [data-a=mode]'); await U.choose(p);
  const room = (await p.textContent('.jb .code')).trim(), inSight = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, sel);
  U.assert(await inSight('.jb .code') && await inSight('.gobar'), say('the room code and the Start button are both in sight on a laptop'));
  if (await p.isVisible('[data-a=setn][data-n=solo]')) await p.click('[data-a=setn][data-n=solo]');
  U.assert(await p.isDisabled('.gobar .btn') && (await p.textContent('.gobar')).includes('Waiting for the first player'), say('an online game can’t start with nobody in it'));
  await phone.goto(url(room)); await phone.waitForSelector('#pname'); await phone.fill('#pname', 'Asha <b>'); await phone.click('#stage form [type=submit]');
  await reads(phone, /Waiting for the game to start/, 'the player waits'); U.assert(await phone.title() === `${name} · Room ${room}`, say('the player’s tab says which room: ' + await phone.title()));
  await p.waitForSelector('[data-a=start]'); U.assert((await p.textContent('.gobar')).includes('1 player: Asha <b>') && await inSight('[data-a=start]'), say('Start says who is in'));
  await p.keyboard.press('Space'); await U.sleep(150); U.assert(await p.isVisible('.poster'), say('Space doesn’t start a game'));

  // playing: the top bar
  const going = async why => { await p.waitForSelector('#b-hold:visible'); U.assert(await p.textContent('#b-hold') === 'Pause' && await p.textContent('#b-ph') === 'Invite · ' + room, say(why)); };
  await p.click('[data-a=start]'); await going('Pause and the room code are in the top bar'); await phone.waitForFunction(() => !/Waiting for the game to start/.test(document.querySelector('#stage').textContent));
  await p.click('#b-ph'); U.assert((await p.textContent('#modal .code')).trim() === room, say('Invite shows the code again')); await p.click('[data-a=closem]');
  await p.click('#b-hold'); U.assert(await p.textContent('#b-hold') === 'Resume' && await p.isVisible('.held [data-a=end]'), say('Pause offers Resume and End game')); await reads(phone, /The game is paused/, 'players read that it is paused');
  await p.click('.held [data-a=hold]'); U.assert(!await p.isVisible('.held'), say('Resume goes on'));

  // leaving, and a second tab
  await p.click('.brand'); await p.click('#modal [data-a=leave]'); await p.waitForSelector('[data-a=resume]'); U.assert((await p.textContent('[data-a=resume]')).includes('Continue your online game'), say('leaving offers to continue'));
  await reads(phone, /The game is paused[\s\S]*Continue/, 'players read what they are waiting for');
  await p.reload(); await p.waitForSelector('[data-a=resume]'); await U.sleep(600);
  const tab = await p.context().newPage(); tab.on('pageerror', e => errs.push(`${name} second tab: ${e.message}`)); await tab.goto(url()); await reads(tab, /open in another tab/, 'a second tab leaves the game alone');
  await tab.click('[data-a=taketab]'); await tab.waitForSelector('[data-a=resume]'); await reads(p, /moved to another tab/, 'unless it is asked to take over');
  const back = () => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });      // as when someone comes back to this tab
  await U.sleep(400); await back(); await U.sleep(700); await reads(p, /moved to another tab/, 'it stays out for as long as the other tab is there');
  await tab.close(); await back(); await p.waitForSelector('[data-a=resume]'); await p.click('[data-a=resume]'); await going('and goes on by itself when that one is closed');
  // Back brings a page back as it was left, clocks and all. The browser of these tests never does, so this only sends the page what it would hear
  await p.evaluate(() => { for (const t of ['pagehide', 'pageshow']) dispatchEvent(new PageTransitionEvent(t, { persisted: true })); }); await p.waitForSelector('[data-a=resume]', { timeout: 8000 });
  await reads(phone, /The game is paused/, 'leaving with a link and coming back with Back pauses too'); await p.click('[data-a=resume]'); await going('Continue goes back to the game');

  // the end
  const end = async () => { await p.click('#b-hold'); await p.click('.held [data-a=end]'); await p.click('#modal [data-a=ok]'); await p.waitForSelector('.win h1'); };
  await end(); U.assert((await p.textContent('.win')).includes('Final scores') && !await p.isVisible('#b-hold') && await inSight('[data-a=again]'), say('End game shows the final scores')); await reads(phone, /Final scores[\s\S]*Stay on this page for the next game/, 'and players see them too');
  U.assert(await phone.locator('[data-a=again], [data-a=change]').count() === 0, say('without buttons that only work on the game screen'));
  await p.keyboard.press('Space'); await U.sleep(150); U.assert(await p.isVisible('.win h1'), say('Space doesn’t start another game'));
  await phone.reload(); await reads(phone, /Final scores/, 'a player who reloads is back at the final scores'); await U.sleep(300);
  U.assert(await p.isVisible('[data-a=again]') && await p.isVisible('[data-a=change]') && await p.locator('.gobar').count() === 1, say('the buttons for another game stay when players come and go: ' + await p.textContent('.gobar')));
  await p.click('.brand'); U.assert((await p.textContent('[data-a=resume]')) === 'See the final scores', say('the welcome screen still has the scores')); await p.click('[data-a=resume]');
  await p.click('[data-a=again]'); await going('Play again starts another game with the same players'); U.assert(!/Final scores/.test(await phone.textContent('#stage')) || await U.until(async () => !/Final scores/.test(await phone.textContent('#stage'))), say('and players go along'));
  await end(); await p.click('[data-a=change]'); U.assert(await p.isVisible('.poster') && (await p.textContent('.gobar')).includes('1 player: Asha <b>'), say('Change players or settings opens the setup screen, and nobody has to join again'));
  U.noErrors(errs); await p.context().close(); await phone.context().close();
}

async function twice(browser, name, url) {       // double taps where a dialog comes up or goes away, with a paused game waiting. Start asks if that game may go, and the second tap lands on a button of that question. It can't be the answer, but going on can
  const errs = [], say = m => `${name}: ${m}`, p = await U.newPage(browser, devices['iPhone 13'], errs, name + ' double tap'); await p.clock.install();
  await p.goto(url()); await p.click('.mode.lo [data-a=mode][data-m=local]'); await U.choose(p); await p.click('[data-a=start]'); await p.waitForSelector('#b-hold:visible'); await p.click('.brand'); await p.click('#modal [data-a=leave]'); await p.waitForSelector('[data-a=resume]');
  const b = p.locator('.mode.on [data-a=mode]'); await b.scrollIntoViewIfNeeded(); await U.sleep(600); await p.clock.pauseAt(Date.now() + 60000);      // the clock stands still, so however slow this computer is, the taps are as quick as can be
  const r = await b.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2, tap = async () => { await p.touchscreen.tap(x, y); await U.sleep(150); }, asks = async () => await p.isVisible('#modal [data-a=ok]') && await p.isVisible('[data-a=resume]');
  await tap(); await tap(); U.assert(await asks(), say('a double tap on Start asks first, and doesn’t clear the game that is waiting'));
  await p.evaluate(([x, y]) => { const c = document.querySelector('#modal [data-a=closem]').getBoundingClientRect(); document.querySelector('.dlg').style.translate = `${x - c.left - c.width / 2}px ${y - c.top - c.height / 2}px`; }, [x, y]);      // now Cancel is right over Start
  await p.clock.runFor(1000); await tap(); await tap(); U.assert(!await p.isVisible('#modal'), say('a double tap on Cancel doesn’t press what was under it'));
  await p.clock.runFor(1000); await p.mouse.move(x, y); for (const held of [200, 0]) { await p.mouse.down(); await p.clock.runFor(held + 1); await p.mouse.up(); await U.sleep(150); if (held) await p.clock.runFor(320); }
  U.assert(await asks(), say('a slow double tap on Start, held for 0.2 seconds and once more 0.3 seconds later, asks first too'));
  for (let i = 0; i < 2; i++) { await p.clock.runFor(400); await tap(); } await p.clock.resume(); U.assert(await U.until(() => p.isVisible('.poster'), 40, 100), say('whoever goes on tapping there gets through')); U.noErrors(errs); await p.context().close();
}

async function exits(browser, name, url, ctx) {  // nobody leaves a game by accident: every way out asks first, and Stay changes nothing
  const errs = [], say = m => `${name}: ${m}`, p = await U.newPage(browser, LAPTOP, errs, name + ' leaving'), phone = await U.newPage(browser, devices['iPhone 13'], errs, name + ' leaving phone');
  const asks = async (q, title, why) => { await q.waitForSelector('#modal [data-a=stay]', { timeout: 5000 }).catch(() => {}); U.assert(await q.isVisible('#modal') && (await q.textContent('#dlg-t')) === title && await q.evaluate(() => document.activeElement.dataset.a) === 'stay', say(why)); };
  const stay = async (q, sel, why) => { await q.click('#modal [data-a=stay]'); await U.sleep(400); U.assert(!await q.isVisible('#modal') && await q.isVisible(sel), say(why)); };      // it takes the page a moment to be ready for the next Back
  const back = q => q.evaluate(() => { history.back(); }), home = q => U.until(async () => (await q.title().catch(() => '')) === 'Who What', 40, 100);
  const own = async (q, why) => { const d = q.waitForEvent('dialog', { timeout: 5000 }).catch(() => null); await q.evaluate(() => { setTimeout(() => location.reload()); }); const x = await d; U.assert(x && x.type() === 'beforeunload', say(why)); await x.dismiss(); };
  await p.goto(url()); await p.click('.mode.on [data-a=mode]'); await U.choose(p); if (await p.isVisible('[data-a=setn][data-n=solo]')) await p.click('[data-a=setn][data-n=solo]');
  await phone.goto(U.homeUrl(ctx)); await phone.goto(url((await p.textContent('.jb .code')).trim())); await phone.waitForSelector('#pname'); await phone.fill('#pname', 'Asha'); await phone.click('#stage form [type=submit]'); await p.waitForSelector('[data-a=start]');
  await p.click('.plat'); await asks(p, 'Leave the room?', 'the link to all games asks when players are waiting'); await stay(p, '.jb .code', 'and Stay stays in the room');
  await p.click('[data-a=start]'); await p.waitForSelector('#b-hold:visible'); await phone.waitForFunction(() => !/Waiting for the game to start/.test(document.querySelector('#stage').textContent));

  // the game screen: the game's name, the link, Back and the browser's own question
  await p.click('.brand'); await asks(p, 'Leave the game?', 'the game’s name asks'); U.assert((await p.textContent('#modal')).includes('stops for everyone'), say('and says what leaving does')); await p.keyboard.press('Escape'); U.assert(!await p.isVisible('#modal') && await p.isVisible('#b-hold'), say('Escape stays'));
  await p.click('.plat'); await asks(p, 'Leave the game?', 'the link to all games asks'); await stay(p, '#b-hold', 'and Stay goes on with the game');
  for (const n of ['Back asks', 'and asks again the next time']) { await back(p); await asks(p, 'Leave the game?', n); await stay(p, '#b-hold', 'Stay after Back goes on with the game'); }
  await p.click('#b-ph'); await back(p); U.assert(await U.until(async () => !await p.isVisible('#modal'), 20, 100) && await p.isVisible('#b-hold'), say('with a dialog open, Back only closes that'));
  await own(p, 'closing or reloading the tab gets the browser’s own question'); U.assert(await p.isVisible('#b-hold'), say('and staying there changes nothing'));

  // a player's phone
  await back(phone); await asks(phone, 'Leave the room?', 'Back asks on a player’s phone'); const seat = await phone.textContent('.phd'); await phone.keyboard.press('Space'); await U.sleep(400);
  U.assert(!await phone.isVisible('#modal') && await phone.textContent('.phd') === seat, say('Space presses Stay, and doesn’t play')); await own(phone, 'a player gets the browser’s own question too');
  await back(phone); await asks(phone, 'Leave the room?', 'Back asks a player again'); await phone.click('#modal [data-a=leave]'); U.assert(await home(phone), say('Leave goes back to where the player came from'));
  await phone.goForward(); U.assert(await U.until(async () => (await phone.textContent('.phd').catch(() => '')).includes('Asha') && !await phone.isVisible('#pname'), 60, 100), say('someone who comes back has their place again'));

  // nothing to lose any more, so nobody is asked
  await p.click('#b-hold'); await p.click('.held [data-a=end]'); await p.click('#modal [data-a=ok]'); await p.waitForSelector('.win h1'); await phone.waitForFunction(() => /Final scores/.test(document.querySelector('#stage').textContent));
  await phone.click('.phd'); await U.sleep(400); await back(phone); U.assert(await home(phone), say('nobody is asked at the final scores'));
  await p.click('.plat'); U.assert(await home(p), say('and the link just works there'));

  // a tab that was opened on the game, as from a QR code or a chat, has nothing to go back to but the list of games
  const [tab] = await Promise.all([phone.context().waitForEvent('page'), phone.evaluate(u => { window.open(u, '_blank', 'noopener'); }, url())]); tab.on('pageerror', e => errs.push(`${name} new tab: ${e.message}`));
  await tab.click('[data-a=mode][data-m=local]'); await U.choose(tab); await tab.click('[data-a=start]'); await tab.waitForSelector('#b-hold:visible'); await U.sleep(400); await back(tab); await asks(tab, 'Leave the game?', 'around one screen Back asks too');
  U.assert(!(await tab.textContent('#modal')).includes('everyone'), say('and doesn’t talk about other devices')); await tab.click('#modal [data-a=leave]'); U.assert(await home(tab), say('Leave goes to all games when there is nothing before this page'));
  U.noErrors(errs); await p.context().close(); await phone.context().close();
}

async function lost(browser, name, url, code) {  // a code nobody uses
  const errs = [], p = await U.newPage(browser, devices['iPhone 13'], errs, name + ' lost'); await p.goto(url(code)); await p.waitForSelector('#proom', { timeout: 15000 });
  U.assert((await p.textContent('#stage')).includes('No game is using the code ' + code) && await p.isVisible('text=All games'), `${name}: a code nobody uses gets another try`);
  U.noErrors(errs); await p.context().close();
}

async function tabs(browser, ctx) {              // tabs of a game that open at nearly the same moment, as when a browser restores them. Whoever draws which number, one runs it
  const c = await browser.newContext(), all = [await c.newPage(), await c.newPage()], ask = ([n, ms]) => new Promise(ok => setTimeout(() => { const r = Math.random; Math.random = () => n; oneTab.take = null; ok(oneTab('test', () => {}, () => false)); Math.random = r; }, ms));
  const one = (out, numbers) => U.assert(out.filter(x => !x).length === 1, `one of ${numbers.length} tabs runs the game, not ${out.filter(x => !x).length}, with the numbers ${numbers}`);
  for (const numbers of [[.9, .1], [.1, .9]]) {
    await Promise.all(all.map(q => q.goto(U.homeUrl(ctx)))); one(await Promise.all(all.map((q, i) => q.evaluate(ask, [numbers[i], i * 120]))), numbers);
  }
  for (const numbers of [[.5, .9, .1], [.9, .5, .1], [.1, .5, .9]]) {      // three in the very same instant, so their questions cross. One page can play all three
    await all[0].goto(U.homeUrl(ctx)); one(await all[0].evaluate(([f, l]) => Promise.all(l.map(n => eval(f)([n, 0]))), [`(${ask})`, numbers]), numbers);
  }
  await c.close();
}

async function busy(browser, name, url, ctx) {   // a page that says hello over and over, with a name made to look like something else. The setup screen may not be redrawn under someone's hands for it
  const errs = [], say = m => `${name}: ${m}`, p = await U.newPage(browser, LAPTOP, errs, name + ' busy room'); let got = 0;
  await p.goto(url()); await p.click('.mode.on [data-a=mode]'); await U.choose(p); if (await p.isVisible('[data-a=setn][data-n=solo]')) await p.click('[data-a=setn][data-n=solo]');
  const room = `${ctx.base.replace(/^http/, 'ws')}api/room/${(await p.textContent('.jb .code')).trim()}/ws?role=player&dev=busy`, all = [];
  const join = () => new Promise(ok => { const ws = new WebSocket(room); ws.onmessage = e => { if (ws === all[0] && String(e.data).startsWith('{') && JSON.parse(e.data).topic === 'host') got++; }; ws.onopen = () => { all.unshift(ws); ok(); }; });
  const hi = n => all[0].send(JSON.stringify({ topic: 'in', m: { t: 'hi', dev: 'busy', team: -1, need: 0, name: n, id: String(Math.random()) } })); await join();
  U.assert(await U.until(async () => { hi('\u202eAsha\u200b\n'); return (await p.textContent('.gobar')).includes('1 player: Asha'); }, 40, 100) && !/[\u200b\u202e]/.test(await p.textContent('#stage')), say('invisible characters are taken out of a name'));
  await p.evaluate(() => { window.drawn = 0; new MutationObserver(() => { window.drawn++; }).observe(document.querySelector('#stage'), { childList: true }); });
  for (let i = 0; i < 6; i++) { hi('Asha'); await U.sleep(60); }
  U.assert(await p.evaluate(() => window.drawn) === 0, say('the same hello again changes nothing on the game screen'));
  // up to three tries, because on a slow computer they can all arrive at once. Each on a connection of its own, because a room takes 40 messages from one and drops the rest
  got = 0; for (let k = 0; k < 3 && got < 2; k++) { await join(); await U.sleep(300); got = 0; for (let i = 0; i < 40; i++) { hi('Asha ' + i % 7); await U.sleep(12); } await U.until(() => got > 1, 20, 100); }
  U.assert(got > 1, say(`players still hear from a busy game screen: ${got} messages`));
  all.forEach(ws => ws.close(1000)); U.assert(await U.until(async () => await p.isDisabled('.gobar .btn') && (await p.textContent('.gobar')).includes('Nobody is connected right now'), 30, 100), say('nobody can start a game when the last player has left: ' + await p.textContent('.gobar')));
  U.noErrors(errs); await p.context().close();
}

module.exports = {
  name: 'Every game goes the same way: pictures, Online or Local, setup, pause and invite, leaving only on purpose, continue, one tab, a double tap, end, final scores',
  async run(browser, ctx) {
    try {
      await tabs(browser, ctx);
      for (const [name, url, code] of [['Cinephile', room => room ? U.playerUrl(ctx, room) : U.hostUrl(ctx), 'ZQXJ'], ['Math Battle', room => U.mathUrl(ctx, room), 'MQXJ'], ['Fact or Fake', room => U.factUrl(ctx, room), 'FQXJ'], ['Who Da Contri?', room => U.contriUrl(ctx, room), 'CQXJ'], ['IPL HAWA', room => U.hawaUrl(ctx, room), 'HQXJ']])
        await Promise.all([start(browser, name, url).then(() => play(browser, name, url)), fits(browser, name, url), lost(browser, name, url, code), twice(browser, name, url), exits(browser, name, url, ctx), !ctx.broker && busy(browser, name, url, ctx)]);
    } finally { await Promise.all(browser.contexts().map(c => c.close())); }
  }
};
