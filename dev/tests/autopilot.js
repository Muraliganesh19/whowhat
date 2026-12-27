// Cinephile has no host: once it is started, the app has to get through the whole game with nobody touching anything.
const U = require('./util');
module.exports = {
  name: 'No host: the app runs a whole game of Cinephile by itself, Pause holds it, and the next game has other questions',
  async run(browser, ctx) {
    const errs = [];
    const open = async (fmts, genre) => {
      const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, genre); await p.clock.install();       // half an hour of game time in a few seconds
      await p.goto(U.hostUrl(ctx)); await p.click('.mode.lo [data-a=mode]'); await U.choose(p, fmts, genre); return p;
    };
    // Goes through a game one second at a time, without replaying every tick in between. each() can do something on the way
    const watch = async (p, each = () => {}) => {
      const seen = []; let mins = 0, s;
      for (; mins < 60; mins += 1 / 60) {
        s = await U.state(p); if (s.view !== seen[seen.length - 1]) seen.push(s.view);
        if (s.view === 'final') break;
        await each(s); await p.clock.fastForward(1000);
      }
      return { seen: seen.join(), mins, s };
    };

    await Promise.all([(async () => {
      const p = await open(['movie', 'star', 'dialogue'], 'bollywood'), said = +/about (\d+) minutes/.exec(await p.textContent('.poster'))[1];
      U.assert((await p.innerText('body')).includes('The app runs the game'), 'the setup screen says who runs the game');
      for (const a of ['key', 'adj', 'undo', 'right', 'wrong']) U.assert(await p.locator(`[data-a=${a}]`).count() === 0, `no ${a} button`);
      await p.click('text=Start the game'); let held = 0;
      const g = await watch(p, async s => {
        const q = s.q[s.view];
        if (q && q.i === 3 && q.ph === 'open' && s.view !== held) {        // paused, once in every round: nothing moves, buzzes and picks are ignored
          held = s.view; await p.keyboard.press('Space'); const before = JSON.stringify(await U.state(p));
          U.assert(await p.isVisible('.held'), 'the screen says the game is paused');
          await p.clock.fastForward(120000); await p.keyboard.press('q'); await p.keyboard.press('ArrowRight');
          U.assert(JSON.stringify(await U.state(p)) === before, 'nothing changes while the game is paused');
          await p.keyboard.press('Space'); U.assert(!(await p.isVisible('.held')), 'and it carries on');
        }
        if (s.view === 'dialogue' && q.i === 0 && q.ph === 'open') await p.keyboard.press('q');      // buzzes, then never answers
      });
      U.assert(g.seen === 'rules,movie,star,dialogue,final' && held === 'dialogue', `the screens came in this order: ${g.seen}`);
      U.assert(g.s.teams[0].s.dialogue === -1 && g.s.teams.slice(1, 4).every(t => t.s.movie + t.s.star + t.s.dialogue === 0), 'running out of time costs 1 point, and nobody else scored');
      U.assert(g.mins > said / 2 && g.mins < said + 5, `a game takes about as long as the setup screen says: ${said} minutes, and with nobody playing ${Math.round(g.mins)}`);
    })(), (async () => {                                                   // the questions a browser has had are not asked again while there are others
      const p = await open(['movie'], 'dc'); await p.click('text=Start the game'); const a = await watch(p); await p.click('[data-a=again]'); const b = await watch(p);
      U.assert(a.seen === 'rules,movie,final' && b.seen === 'movie,final', `one round goes straight to the final scores, and Play again straight to the round: ${a.seen}, then ${b.seen}`);
      const pool = await p.evaluate(() => CINE.GENRES.find(g => g.id === 'dc').movie.length), all = new Set([...a.s.q.movie.ids, ...b.s.q.movie.ids]);
      U.assert(all.size === Math.min(20, pool), `the second game has other questions: ${all.size} different ones out of ${pool}`);
    })()]);
    U.noErrors(errs);
  }
};
