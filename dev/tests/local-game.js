// One shared screen, with keyboard and phone buzzers: the app checks answers and scores them. Then the spending guard, a 6-player solo auction and the reveal.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Local game: automatic scoring, lockout, bonus, spending guard, 6-player auction, reveal',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await p.goto(U.hostUrl(ctx)); await U.sleep(800);
    U.assert(await p.isVisible('.mode.lo'), 'welcome screen shows the Local tile');
    await p.click('.mode.lo [data-a=mode]'); await U.sleep(200);
    for (const [k, v] of [['q', 30], ['a', 2], ['stage', 30], ['bid', 1]]) await U.setClock(p, k, v);
    const key = async (text, not) => p.keyboard.press(String(await U.choice(p, text, not) + 1));
    const q = async v => (await U.state(p)).q[v], pts = async v => (await U.state(p)).teams.slice(0, 4).map(t => t.s[v]).join();
    await p.click('text=Start the game');
    for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');      // skip the waits: rules, round intro, get ready
    await p.keyboard.press('q'); U.assert(await p.locator('.opt').count() === 4, 'four choices after a buzz');
    await key('Thor', true);                                               // Thunder buzzes and is wrong
    await p.keyboard.press('q');                                           // locked out, ignored
    let r = await q('r1');
    U.assert(await pts('r1') === '-1,0,0,0' && r.ph === 'open' && r.buzz === null, `a wrong answer costs 1 and reopens the buzzers: ${await pts('r1')}, ${r.ph}`);
    U.assert(await p.locator('.opt.no').count() === 1, 'the wrong choice is crossed out');
    await p.keyboard.press('p'); await key('Thor');                        // Shields is right, and goes on to the bonus
    r = await q('r1'); U.assert(await pts('r1') === '-1,3,0,0' && r.ph === 'bonus', `a right answer scores 3: ${await pts('r1')}, ${r.ph}`);
    U.assert(r.opts.includes('2011') && new Set(r.opts).size === 4, `the bonus is the year: ${r.opts}`);
    await key('2011'); r = await q('r1');
    U.assert(await pts('r1') === '-1,4,0,0' && r.ph === 'done', 'the right year adds 1');
    U.assert(await U.until(async () => (await q('r1')).i === 1, 40, 250), 'the next clue comes by itself');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('z');
    U.assert(await U.until(async () => (await q('r1')).locked.join() === '2', 20, 200), 'not answering in time counts as wrong');
    U.assert(await pts('r1') === '-1,4,-1,0', 'and costs 1: ' + await pts('r1'));
    for (const k of ['m', 'q']) { await p.keyboard.press(k); await key('Iron Man', true); }
    r = await q('r1'); U.assert(r.ph === 'open' && r.locked.length === 3, 'the last team can still try'); await p.keyboard.press('p'); await key('Iron Man');
    r = await q('r1'); U.assert(r.ph === 'bonus' && await pts('r1') === '-2,7,-1,-1', 'and score: ' + await pts('r1'));
    await key('2008', true); U.assert(await pts('r1') === '-2,7,-1,-1' && (await q('r1')).ph === 'done', 'a wrong bonus costs nothing');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
    for (const k of ['q', 'p', 'z']) { await p.keyboard.press(k); await key('The Avengers', true); }
    r = await q('r1'); U.assert(r.ph === 'done' && r.win === null && r.locked.length === 3, 'with one choice left the question ends, so nobody gets it for free');

    await U.jump(p, 'r2', { a: 20 }); for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowRight');
    await p.evaluate(() => {       // a double click on a buzzer must not answer as well. In one go, so that a slow computer can't come between
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true })); [...document.querySelectorAll('.opt')].find(b => b.textContent.includes('Doctor Strange')).click();
    });
    U.assert(await p.locator('.opt').count() === 6 && (await q('r2')).ph === 'buzz', 'six choices in round 2, and a click right after the buzz is ignored'); await U.sleep(600);
    await p.click(`.opt >> nth=${await U.choice(p, 'Doctor Strange')}`);
    U.assert(await pts('r2') === '0,0,0,5' && (await q('r2')).ph === 'done', 'right on the first clue is worth 5: ' + await pts('r2'));
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone');
    await phone.goto(U.playerUrl(ctx, await U.roomOf(p))); await phone.waitForSelector('.ptm[data-t="1"]'); await phone.click('.ptm[data-t="1"]');
    for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowRight');
    await phone.waitForSelector('.pbuzz.go'); await phone.click('.pbuzz'); await phone.waitForSelector('.picks .opt'); await U.sleep(700);
    U.assert((await q('r2')).buzz === 1, 'a phone buzzes for its team');
    await phone.click(`.picks .opt >> nth=${await U.choice(p, 'Gamora')}`);
    U.assert(await U.until(async () => await pts('r2') === '0,5,0,5'), 'and answers from the phone: ' + await pts('r2'));

    await p.click('#nav [data-v=setup]'); await p.click('.segb[data-n=solo]'); await p.click('[data-a=ok]');   // six players, the most there can be
    for (let i = 0; i < 4; i++) await p.click('[data-a=addp]');
    await U.jump(p, 'r4'); await p.keyboard.press('ArrowRight');           // deal
    const keys = ['q', 'p', 'z', 'm', 'g', 'j']; let s;
    for (let i = 0; i < 24; i++) {
      await p.keyboard.press('ArrowRight');                                // open bidding
      if (i === 0) { for (let k = 0; k < 30; k++) await p.keyboard.press(k % 2 ? 'q' : 'p'); }
      else if (i % 5 !== 2) await p.keyboard.press(keys[i % 6]);           // every fifth lot gets no bids
      await U.sleep(1250);
      if (i === 0) { s = await U.state(p); U.assert(s.au.res[0] && s.au.res[0].p === 27, `spending guard should cap the first lot at 27, got ${JSON.stringify(s.au.res[0])}`); }
      await p.keyboard.press('ArrowRight');
    }
    s = await U.state(p); U.assert(s.au.ph === 'done', 'auction ends after 24 lots');
    await U.until(async () => { await p.keyboard.press('ArrowRight'); return (await U.state(p)).view === 'final'; }, 60, 350);
    s = await U.state(p);
    U.assert(s.view === 'final', `reveal should end on the final screen, was ${s.view}`);
    U.assert(s.rv.ranks.length === 6 && s.rv.ranks.every(r => s.teams[r.t].s.r4 === r.pts), 'every player gets their auction points');
    U.assert(s.rv.sq.flat().some(x => x.free), 'unsold lots leave empty slots that get free heroes');
    U.noErrors(errs);
  }
};
