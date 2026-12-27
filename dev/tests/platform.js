// The Who What home page: game grid, links into the games and back, room-code join, the old address of Cinephile, and layout on phone and laptop.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Platform home: game grid, links, join box, old Trivia Night links, layout',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'platform');
    await p.routeWebSocket(/^wss:/, () => {});         // links between pages drop ?broker=, and tests leave the real public relays alone
    await p.goto(U.homeUrl(ctx)); await U.sleep(500);
    U.assert(await p.title() === 'Who What', 'platform title is Who What');
    U.assert(await p.locator('.card').count() === 9, 'grid shows 9 games');
    U.assert(await p.locator('a.card').count() === 5 && await p.locator('.card.soon').count() === 4, 'five playable games, four coming soon');
    await p.click('.card.soon >> nth=0'); await U.sleep(100);
    U.assert((await p.textContent('#toast')).includes('coming soon'), 'tapping a coming-soon game explains it');
    await p.click('a.card >> nth=1'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(p.url().includes('/math/') && await p.isVisible('.mode.on'), 'Math Battle card opens its welcome screen'); await p.click('.plat'); await p.waitForLoadState('load'); await U.sleep(300);
    await p.click('a.card >> nth=2'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(p.url().includes('/fact/') && await p.isVisible('.mode.on'), 'Fact or Fake card opens its welcome screen'); await p.click('.plat'); await p.waitForLoadState('load'); await U.sleep(300);
    await p.click('a.card >> nth=3'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(p.url().includes('/contri/') && await p.isVisible('.mode.on'), 'Who Da Contri? card opens its welcome screen'); await p.click('.plat'); await p.waitForLoadState('load'); await U.sleep(300);
    await p.click('a.card >> nth=4'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(p.url().includes('/hawa/') && await p.isVisible('.mode.on'), 'IPL HAWA card opens its welcome screen'); await p.click('.plat'); await p.waitForLoadState('load'); await U.sleep(300);
    await p.click('a.card >> nth=0'); await p.waitForLoadState('load'); await U.sleep(600);
    U.assert(p.url().includes('/cinephile/') && await p.isVisible('.mode.on'), 'Cinephile card opens the game’s welcome screen');
    await p.click('.plat'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(await p.title() === 'Who What', 'the ‹ Who What link returns to the platform');
    await p.fill('#room', 'abc'); await p.click('#join button'); await U.sleep(100);
    U.assert(!p.url().includes('room='), 'a short room code is rejected');
    await p.fill('#room', 'wxyz'); await p.click('#join button'); await p.waitForLoadState('load'); await U.sleep(300);
    U.assert(/\/cinephile\/(index\.html)?\?room=WXYZ/.test(p.url()), 'join box sends players to Cinephile with the code: ' + p.url());
    await p.goto(U.homeUrl(ctx)); await p.fill('#room', 'mxyz'); await p.click('#join button'); await p.waitForURL(/\/math\/(index\.html)?\?room=MXYZ/);        // the first letter says which game a code is for
    await p.goto(U.playerUrl(ctx, 'MXYZ')); await p.waitForURL(/\/math\/(index\.html)?\?room=MXYZ/);
    await p.goto(U.homeUrl(ctx)); await p.fill('#room', 'fxyz'); await p.click('#join button'); await p.waitForURL(/\/fact\/(index\.html)?\?room=FXYZ/);
    await p.goto(U.homeUrl(ctx)); await p.fill('#room', 'cxyz'); await p.click('#join button'); await p.waitForURL(/\/contri\/(index\.html)?\?room=CXYZ/);
    await p.goto(U.homeUrl(ctx)); await p.fill('#room', 'hxyz'); await p.click('#join button'); await p.waitForURL(/\/hawa\/(index\.html)?\?room=HXYZ/);
    // Cinephile was Trivia Night, at another address. Links that people still have, also to a room, go on to the new one
    for (const [old, want] of [['trivia/', /\/cinephile\/(index\.html)?$/], ['trivia/index.html?room=WXYZ', /\/cinephile\/(index\.html)?\?room=WXYZ$/], ['trivia/?join', /\/cinephile\/(index\.html)?\?join$/]]) {
      await p.goto(ctx.base + old, { waitUntil: 'commit' }).catch(() => {}); await p.waitForURL(want, { timeout: 5000 }).catch(() => {}); U.assert(want.test(p.url()), `an old link to ${old} goes on: ${p.url()}`);
    }
    await p.goto('about:blank'); await p.goto(ctx.base, { waitUntil: 'load' }); await p.goto(ctx.base + 'trivia/', { waitUntil: 'commit' }).catch(() => {}); await p.waitForSelector('.home'); await p.goBack(); U.assert(await U.until(async () => await p.title() === 'Who What', 20, 100), 'and Back doesn’t get stuck there');
    for (const opts of [{ viewport: { width: 1366, height: 768 } }, { ...devices['iPhone 13'] }]) {
      const q = await U.newPage(browser, opts, errs, 'layout');
      await q.goto(ctx.base); await U.sleep(400);
      const [sw, w] = await q.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      U.assert(sw <= w, `no sideways scroll at ${w}px (page is ${sw}px wide)`);
    }
    U.noErrors(errs);
  }
};
