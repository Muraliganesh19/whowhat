// Online mode: the person who started the game plays too, with a phone and a laptop player who join by room code, through to the final screen.
// On the same-Wi-Fi server it is played as Local on own devices, which has to go exactly the same way.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Online game: the starter and two remote players buzz, answer, bid and see the reveal',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(1000); const mode = ctx.kind === 'lan' ? 'wifi' : 'online';
    await host.click(`[data-a=mode][data-m=${mode}]`); await U.sleep(400); U.assert((await U.state(host)).mode === mode, 'the game is played the way that was picked');
    await U.setClock(host, 'q', 60); await U.setClock(host, 'a', 20); await host.click('[data-a=you][data-t="0"]');
    const room = await U.roomOf(host);
    const via = ctx.broker ? 'relay servers' : 'game server';
    U.assert(await U.until(async () => (await host.textContent('.netst')).includes(via)), `the game connects through the ${via}`);
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone');
    const laptop = await U.newPage(browser, { viewport: { width: 1280, height: 800 } }, errs, 'laptop');
    await phone.goto(U.playerUrl(ctx, room)); await laptop.goto(U.playerUrl(ctx, room));
    U.assert(await U.until(() => phone.isVisible('.ptm[data-t="1"]')), 'phone sees the team picker');
    await phone.click('.ptm[data-t="1"]');
    await U.until(() => laptop.isVisible('.ptm[data-t="2"]')); await laptop.click('.ptm[data-t="2"]');
    await host.click('text=Start the game');
    U.assert(await U.until(async () => /Thunder0?\s*1 player · you/.test((await host.textContent('#board')).replace(/\s+/g, ' ')) && (await host.textContent('#board')).split('1 player').length === 4), 'the board shows who joined, and which team is yours');
    U.assert(await U.until(async () => (await laptop.textContent('.mirv')).includes('How tonight works')), 'players see the rules screen');
    U.assert((await laptop.textContent('.flow')).includes('round 1') && !(await laptop.isVisible('.flow .btn')), 'and what comes next, without the skip button');

    for (let i = 0; i < 3; i++) await host.keyboard.press('ArrowRight');
    const label = (p, text) => U.until(async () => (await p.textContent('.pill').catch(() => '')).includes(text), 60, 200);
    const pts = async () => (await U.state(host)).teams.slice(0, 3).map(t => t.s.r1).join(), q = async () => (await U.state(host)).q.r1;
    U.assert(await label(phone, 'Buzz'), 'phone shows the Buzz button');
    await host.keyboard.press('p'); U.assert((await q()).buzz === null, 'online, nobody can buzz for another team with its key');
    await laptop.keyboard.press('Space');                                  // laptop players can buzz with the space bar
    U.assert(await U.until(async () => (await q()).buzz === 2), 'the game receives the laptop buzz');
    U.assert(await label(phone, 'Wait') && await label(host, 'Wait'), 'other players see who buzzed');
    U.assert(await phone.locator('.mirv .opt').count() === 4 && await phone.locator('.picks').count() === 0, 'they see the choices but can’t pick');
    await laptop.waitForSelector('.picks .opt'); await U.sleep(700);
    await laptop.keyboard.press(String(await U.choice(host, 'Thor', true) + 1));
    U.assert(await U.until(async () => await pts() === '0,0,-1'), 'a wrong pick costs 1: ' + await pts());
    await label(phone, 'Buzz'); await phone.click('.pill'); await phone.waitForSelector('.picks .opt'); await U.sleep(700);
    await phone.click(`.picks .opt >> nth=${await U.choice(host, 'Thor')}`);
    U.assert(await U.until(async () => await pts() === '0,3,-1' && (await q()).ph === 'bonus'), 'a right pick scores 3: ' + await pts());
    await U.until(async () => (await phone.textContent('.picks').catch(() => '')).includes('Which year')); await U.sleep(700);
    await phone.click(`.picks .opt >> nth=${await U.choice(host, '2011')}`);
    U.assert(await U.until(async () => await pts() === '0,4,-1'), 'and the bonus 1 more: ' + await pts());
    U.assert(await U.until(async () => (await laptop.textContent('.mirv')).includes('Thor')), 'players see the answer');
    await host.keyboard.press('ArrowRight'); await host.keyboard.press('ArrowRight');
    U.assert(await label(host, 'Buzz'), 'the person who started the game has a buzzer'); await host.click('.pill'); await U.sleep(700);
    await host.click(`.picks .opt >> nth=${await U.choice(host, 'Iron Man')}`);
    U.assert(await pts() === '3,4,-1', 'and scores like everyone else: ' + await pts());

    await U.jump(host, 'r4', { bid: 3 }); await host.keyboard.press('ArrowRight'); await U.sleep(200); await host.keyboard.press('ArrowRight');   // deal, open bidding
    U.assert(await label(phone, 'Bid 1'), 'phone shows Bid 1'); await phone.click('.pill');
    await label(laptop, 'Bid 2'); await laptop.click('.pill');
    U.assert(await U.until(async () => { const a = (await U.state(host)).au; return a.res[0] && a.res[0].t === 2 && a.res[0].p === 2; }, 40, 250), 'lot 1 sells to the laptop team for 2');

    await U.jump(host, 'r4', { bid: 1 });
    for (let i = 1; i < 16; i++) { await host.keyboard.press('ArrowRight'); await host.keyboard.press('ArrowRight'); await host.keyboard.press('Space'); await U.sleep(1250); }   // next lot, open, bid from the game screen
    U.assert((await U.state(host)).au.own[0].length === 4, 'the starter wins heroes from the game screen');
    await U.until(async () => { await host.keyboard.press('ArrowRight'); return (await U.state(host)).view === 'final'; }, 60, 400);
    U.assert(await U.until(async () => (await phone.textContent('.mirv')).includes('Scores by round')), 'players see the final scores');
    U.noErrors(errs);
  }
};
