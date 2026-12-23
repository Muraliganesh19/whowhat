// One shared screen, keyboard buzzers: scoring, lockout, undo, the spending guard, a 6-team auction and the reveal.
const U = require('./util');
module.exports = {
  name: 'Local game: buzzers, undo, spending guard, 6-team auction, reveal',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await p.goto(U.hostUrl(ctx)); await U.sleep(800);
    U.assert(await p.isVisible('.mode.lo'), 'welcome screen shows the Local tile');
    await p.click('.mode.lo [data-a=mode]'); await U.sleep(200);
    for (const [k, v] of [['q', 3], ['a', 2], ['stage', 2], ['bid', 1]]) await U.setClock(p, k, v);
    await p.click('text=Start the game');
    await p.keyboard.press('Space'); await p.keyboard.press('Space'); await p.keyboard.press('Space'); // to round 1, begin, show clue
    await p.keyboard.press('q'); await p.keyboard.press('Backspace');   // Thunder buzzes and is wrong
    await p.keyboard.press('q');                                         // locked out, ignored
    await p.keyboard.press('p'); await p.keyboard.press('Enter');        // Shields is right
    let s = await U.state(p);
    U.assert(s.teams[0].s.r1 === -1 && s.teams[1].s.r1 === 3 && s.q.r1.ph === 'done', `round 1 scoring was ${s.teams[0].s.r1} / ${s.teams[1].s.r1}, phase ${s.q.r1.ph}`);
    await p.keyboard.press('Control+z'); s = await U.state(p);
    U.assert(s.q.r1.ph === 'buzz' && s.teams[1].s.r1 === 0, 'undo puts the question back to the buzz');

    await p.click('#nav [data-v=setup]'); await p.click('text=6 teams'); await U.sleep(100);
    await p.click('#nav [data-v=r4]'); await p.keyboard.press('Space');  // deal
    const keys = ['q', 'p', 'z', 'm', 'g', 'j'];
    for (let i = 0; i < 24; i++) {
      await p.keyboard.press('Space');                                    // open bidding
      if (i === 0) { for (let k = 0; k < 30; k++) await p.keyboard.press(k % 2 ? 'q' : 'p'); }
      else if (i % 5 !== 2) await p.keyboard.press(keys[i % 6]);          // every fifth lot gets no bids
      await U.sleep(1250);
      if (i === 0) { s = await U.state(p); U.assert(s.au.res[0] && s.au.res[0].p === 27, `spending guard should cap the first lot at 27, got ${JSON.stringify(s.au.res[0])}`); }
      await p.keyboard.press('ArrowRight');
    }
    s = await U.state(p); U.assert(s.au.ph === 'done', 'auction ends after 24 lots');
    await p.keyboard.press('Space'); await U.sleep(200);                  // start the reveal
    await U.until(async () => { await p.keyboard.press('Space'); return (await U.state(p)).view === 'final'; }, 60, 350);
    s = await U.state(p);
    U.assert(s.view === 'final', `reveal should end on the final screen, was ${s.view}`);
    U.assert(s.rv.ranks.length === 6 && s.rv.ranks.every(r => s.teams[r.t].s.r4 === r.pts), 'every team gets its auction points');
    U.assert(s.rv.sq.flat().some(x => x.free), 'unsold lots leave empty slots that get free heroes');
    U.noErrors(errs);
  }
};
