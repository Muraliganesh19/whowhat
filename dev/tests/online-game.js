// Online mode: the person who started the game plays too, with a phone and a laptop player who join by room code, through to the final screen.
// On the same-Wi-Fi server it is played as Local on own devices, which has to go exactly the same way.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Cinephile online: the starter and two remote players buzz, answer and see the whole game on their own screens',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(1000); const mode = ctx.kind === 'lan' ? 'wifi' : 'online';
    await host.click(`[data-a=mode][data-m=${mode}]`); U.assert((await U.state(host)).mode === mode, 'the game is played the way that was picked'); await U.choose(host);
    await U.setClock(host, 'q', 60); await U.setClock(host, 'a', 20); await U.setClock(host, 'stage', 60); await host.click('[data-a=you][data-t="0"]');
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
    U.assert(await U.until(async () => /Popcorn0?\s*1 player · you/.test((await host.textContent('#board')).replace(/\s+/g, ' ')) && (await host.textContent('#board')).split('1 player').length === 4), 'the board shows who joined, and which team is yours');
    U.assert(await U.until(async () => (await laptop.textContent('.mirv')).includes('How tonight works')), 'players see the rules screen');
    U.assert((await laptop.textContent('.flow')).includes('Round 1 · Guess the Movie') && !(await laptop.isVisible('.flow .btn')), 'and what comes next, without the skip button');

    await U.jump(host, 'movie', { bonus: [true] }); for (let i = 0; i < 2; i++) await host.keyboard.press('ArrowRight');
    const label = (p, text) => U.until(async () => (await p.textContent('.pill').catch(() => '')).includes(text), 60, 200);
    const pts = async v => (await U.state(host)).teams.slice(0, 3).map(t => t.s[v]).join(), q = async v => (await U.state(host)).q[v];
    const picks = async (p, wrong) => { await p.waitForSelector('.picks .opt'); await U.sleep(700); await p.click(`.picks .opt >> nth=${await U.choice(host, wrong)}`); };
    U.assert(await label(phone, 'Buzz'), 'phone shows the Buzz button');
    await host.keyboard.press('p'); U.assert((await q('movie')).buzz === null, 'online, nobody can buzz for another team with its key');
    await laptop.keyboard.press('Space');                                  // laptop players can buzz with the space bar
    U.assert(await U.until(async () => (await q('movie')).buzz === 2), 'the game receives the laptop buzz');
    U.assert(await label(phone, 'Wait') && await label(host, 'Wait'), 'other players see who buzzed');
    U.assert(await phone.locator('.mirv .opt').count() === 4 && await phone.locator('.picks').count() === 0, 'they see the choices but can’t pick');
    await laptop.waitForSelector('.picks .opt'); await U.sleep(700);
    await laptop.keyboard.press(String(await U.choice(host, true) + 1));
    U.assert(await U.until(async () => await pts('movie') === '0,0,-1'), 'a wrong pick costs 1: ' + await pts('movie'));
    await label(phone, 'Buzz'); await phone.click('.pill'); await picks(phone);
    U.assert(await U.until(async () => await pts('movie') === '0,3,-1' && (await q('movie')).ph === 'bonus'), 'a right pick scores 3: ' + await pts('movie'));
    const it = await U.question(host); await U.until(async () => (await phone.textContent('.picks').catch(() => '')).includes(it.ask)); await picks(phone);
    U.assert(await U.until(async () => await pts('movie') === '0,4,-1'), 'and the bonus 1 more: ' + await pts('movie'));
    U.assert(await U.until(async () => (await laptop.textContent('.mirv')).includes(it.a) && (await laptop.textContent('.mirv')).includes('+3 +1 bonus')), 'players see the answer');
    await host.keyboard.press('ArrowRight'); await host.keyboard.press('ArrowRight');
    U.assert(await label(host, 'Buzz'), 'the person who started the game has a buzzer'); await host.click('.pill'); await picks(host);
    U.assert(await pts('movie') === '3,4,-1', 'and scores like everyone else: ' + await pts('movie'));

    // The clues about a star, on every screen
    await U.jump(host, 'star'); for (let i = 0; i < 2; i++) await host.keyboard.press('ArrowRight');
    for (const p of [phone, laptop]) U.assert(await U.until(async () => await p.locator('.mirv .cc').count() === 5 && await p.locator('.mirv .cc.up').count() === 1 && (await p.textContent('.mirv')).includes('Worth 5 points now')), 'players see the first clue and what it is worth');
    await label(phone, 'Buzz'); await phone.click('.pill'); await phone.waitForSelector('.picks .opt'); U.assert(await phone.locator('.picks .opt').count() === 6, 'six choices for a star'); await picks(phone);
    U.assert(await U.until(async () => await pts('star') === '0,5,0'), 'right on the first clue is worth 5: ' + await pts('star'));
    U.assert(await U.until(async () => await laptop.locator('.mirv .cc.up').count() === 5), 'and then everyone sees every clue');
    await host.keyboard.press('ArrowRight'); await host.keyboard.press('ArrowRight');      // the next star. Nobody plays for Reels, so nobody has to wait for them when the other three are wrong
    for (const p of [phone, laptop, host]) { U.assert(await label(p, 'Buzz'), 'whoever is left can buzz'); await p.click('.pill'); await picks(p, true); await U.until(async () => (await q('star')).ph !== 'buzz', 40, 100); }
    const none = await q('star'); U.assert(none.ph === 'done' && none.win === null && none.locked.length === 3 && await pts('star') === '-1,4,-1', `the question is over when every team with a player is out: ${none.ph}, ${none.locked}, ${await pts('star')}`);

    // The last line, and the final scores
    await U.jump(host, 'dialogue', { i: 9 }); await host.keyboard.press('ArrowRight'); await label(laptop, 'Buzz'); await laptop.keyboard.press('Space'); await picks(laptop);
    U.assert(await U.until(async () => await pts('dialogue') === '0,0,2'), 'a right line scores 2: ' + await pts('dialogue')); if ((await q('dialogue')).ph === 'bonus') await picks(laptop, true);
    await U.until(async () => (await q('dialogue')).ph === 'done'); await host.keyboard.press('ArrowRight'); U.assert((await U.state(host)).view === 'final', 'after the last line come the final scores');
    for (const p of [phone, laptop]) U.assert(await U.until(async () => (await p.textContent('.mirv')).includes('Scores by round') && (await p.textContent('.mirv')).includes('Dialogue')), 'players see them too');
    U.noErrors(errs);
  }
};
