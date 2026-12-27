// Trivia Night has no host: once it is started, the app has to get through the whole game with nobody touching anything.
const U = require('./util');
module.exports = {
  name: 'No host: the app runs a whole game by itself, and Pause holds it',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'game');
    await p.clock.install();                                               // 40 minutes of game time in a few seconds
    await p.goto(U.hostUrl(ctx)); await p.click('.mode.lo [data-a=mode]');
    U.assert((await p.innerText('body')).includes('The app runs the game'), 'the setup screen says who runs the game');
    for (const a of ['key', 'adj', 'undo', 'right', 'wrong']) U.assert(await p.locator(`[data-a=${a}]`).count() === 0, `no ${a} button`);
    await p.click('text=Start the game');
    const seen = ['rules']; let mins = 0, s;
    for (; mins < 90; mins += 1 / 60) {
      s = await U.state(p); if (s.view !== seen[seen.length - 1]) seen.push(s.view);
      if (s.view === 'final') break;
      if (s.view === 'r1' && s.q.r1.i === 3) {                             // paused: nothing moves, buzzes and picks are ignored
        await p.keyboard.press('Space'); const before = JSON.stringify(await U.state(p));
        U.assert(await p.isVisible('.held'), 'the screen says the game is paused');
        await p.clock.fastForward(120000); await p.keyboard.press('q'); await p.keyboard.press('ArrowRight');
        U.assert(JSON.stringify(await U.state(p)) === before, 'nothing changes while the game is paused');
        await p.keyboard.press('Space'); U.assert(!(await p.isVisible('.held')), 'and it carries on');
      }
      if (s.view === 'r3' && s.q.r3.i === 0 && s.q.r3.ph === 'open') await p.keyboard.press('q');      // buzzes, then never answers
      await p.clock.fastForward(1000);                                     // one second at a time, without replaying every tick in between
    }
    U.assert(seen.join() === 'rules,r1,r2,r3,break,r4,reveal,final', `the screens came in this order: ${seen}`);
    U.assert(s.teams[0].s.r3 === -1 && s.teams.slice(1, 4).every(t => t.s.r1 + t.s.r2 + t.s.r3 === 0), 'running out of time costs 1 point, and nobody else scored');
    U.assert(s.au.res.length === 16 && s.au.res.every(r => r === null) && s.rv.st === 'rank' && s.rv.ranks.length === 4, 'the auction and the reveal finished');
    U.assert(mins < 60, `the slowest possible game takes under an hour, not ${Math.round(mins)} minutes`);
    U.noErrors(errs);
  }
};
