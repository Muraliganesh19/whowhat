// Online mode: a phone player and a laptop player join by room code and play through to the final screen.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Online game: two remote players buzz, bid and see the reveal',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(1000);
    await host.click('.mode.on [data-a=mode]'); await U.sleep(400);
    await U.setClock(host, 'bid', 2);
    const room = await U.roomOf(host);
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone');
    const laptop = await U.newPage(browser, { viewport: { width: 1280, height: 800 } }, errs, 'laptop');
    await phone.goto(U.playerUrl(ctx, room)); await laptop.goto(U.playerUrl(ctx, room));
    U.assert(await U.until(() => phone.isVisible('.ptm[data-t="0"]')), 'phone sees the team picker');
    await phone.click('.ptm[data-t="0"]');
    await U.until(() => laptop.isVisible('.ptm[data-t="1"]')); await laptop.click('.ptm[data-t="1"]');
    await host.click('text=Start the game');
    U.assert(await U.until(async () => (await host.textContent('#board')).includes('1 player')), 'host sees players joined');
    U.assert(await U.until(async () => (await laptop.textContent('.mirv')).includes('How tonight works')), 'players see the rules screen');

    await host.keyboard.press('Space'); await host.keyboard.press('Space'); await host.keyboard.press('Space');
    U.assert(await U.until(async () => (await phone.textContent('.pill')).includes('Buzz')), 'phone shows the Buzz button');
    await laptop.keyboard.press('Space');                                 // laptop players can buzz with the space bar
    U.assert(await U.until(async () => (await U.state(host)).q.r1.buzz === 1), 'host receives the laptop buzz');
    U.assert(await U.until(async () => (await phone.textContent('.pill')).includes('Wait')), 'other players see who buzzed');
    await host.keyboard.press('Enter');
    U.assert(await U.until(async () => (await U.state(host)).teams[1].s.r1 === 3), 'correct answer scores 3');
    U.assert(await U.until(async () => (await phone.textContent('.mirv')).includes('Thor')), 'players see the answer');

    await host.click('#nav [data-v=r4]'); await U.sleep(200);
    await host.keyboard.press('Space'); await U.sleep(200); await host.keyboard.press('Space');   // deal, open bidding
    U.assert(await U.until(async () => (await phone.textContent('.pill')).includes('Bid 1')), 'phone shows Bid 1');
    await phone.click('.pill');
    await U.until(async () => (await laptop.textContent('.pill')).includes('Bid 2')); await laptop.click('.pill');
    U.assert(await U.until(async () => { const a = (await U.state(host)).au; return a.res[0] && a.res[0].t === 1 && a.res[0].p === 2; }, 40, 250), 'lot 1 sells to the laptop team for 2');

    const keys = ['q', 'p', 'z', 'm'];
    for (let i = 1; i < 16; i++) { await host.keyboard.press('ArrowRight'); await host.keyboard.press('Space'); await host.keyboard.press(keys[i % 4]); await U.sleep(2300); }
    await host.keyboard.press('ArrowRight'); await U.sleep(200); await host.keyboard.press('Space');   // start the reveal
    await U.until(async () => { await host.keyboard.press('Space'); return (await U.state(host)).view === 'final'; }, 60, 400);
    U.assert(await U.until(async () => (await phone.textContent('.mirv')).includes('Scores by round')), 'players see the final scores');
    U.noErrors(errs);
  }
};
