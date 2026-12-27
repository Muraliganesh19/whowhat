// One shared screen, with keyboard and phone buzzers: the app checks the answers and scores them, in every kind of round, up to the final table.
const { devices } = require('playwright');
const U = require('./util');
module.exports = {
  name: 'Cinephile on one screen: automatic scoring, lockout, bonus picks, clue by clue, phone buzzers, final table',
  async run(browser, ctx) {
    const errs = [];
    const p = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await p.goto(U.hostUrl(ctx)); await U.sleep(800);
    U.assert(await p.isVisible('.mode.lo'), 'welcome screen shows the Local tile');
    await p.click('.mode.lo [data-a=mode]'); await U.choose(p, undefined, 'hollywood');
    for (const [k, v] of [['q', 30], ['a', 2], ['stage', 30]]) await U.setClock(p, k, v);
    // The number of the right choice, or of a wrong one. For half a second the bonus question takes none: whoever pressed twice can't have read it
    const key = async wrong => { if ((await now()).ph === 'bonus') await U.sleep(520); await p.keyboard.press(String(await U.choice(p, wrong) + 1)); }, next = async n => { for (let i = 0; i < n; i++) await p.keyboard.press('ArrowRight'); };      // → skips a wait
    const now = async () => { const s = await U.state(p); return s.q[s.view]; }, pts = async v => (await U.state(p)).teams.slice(0, 4).map(t => t.s[v]).join(), stage = () => p.innerText('#stage');
    await p.click('text=Start the game');

    // Guess the Movie: 3 points, and 1 more for the year
    await U.jump(p, 'movie', { bonus: [true, true, true] }); await next(2);      // the round's intro, get ready
    await p.keyboard.press('q'); U.assert(await p.locator('.opt').count() === 4, 'four choices after a buzz');
    await key(true);                                                       // Popcorn buzzes and is wrong
    await p.keyboard.press('q');                                           // locked out, ignored
    let r = await now();
    U.assert(await pts('movie') === '-1,0,0,0' && r.ph === 'open' && r.buzz === null, `a wrong answer costs 1 and reopens the buzzers: ${await pts('movie')}, ${r.ph}`);
    U.assert(await p.locator('.opt.no').count() === 1, 'the wrong choice is crossed out');
    const card = await p.getAttribute('.chip[data-t="0"]', 'aria-label'); U.assert(card === 'Popcorn, -1 points, Key Q, locked out', 'a screen reader can tell, too: ' + card);
    await p.keyboard.press('p'); U.assert(/^Stunts buzzed\.( [1-4]: [^:]+\.){3}$/.test(await p.textContent('#aloud')), 'and is told who buzzed, and the choices that are left: ' + await p.textContent('#aloud'));
    const right = String(await U.choice(p) + 1); await p.evaluate(k => {       // Stunts is right. Two of them press the number, and that must not answer the bonus question as well
      for (let i = 0; i < 2; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    }, right);
    const q = await U.question(p); r = await now(); U.assert(await pts('movie') === '-1,3,0,0' && r.ph === 'bonus' && !r.tried.length, `a right answer scores 3 and goes on to the bonus: ${await pts('movie')}, ${r.ph}`);
    U.assert(r.opts.includes(q.ba) && new Set(r.opts).size === 4 && r.opts.every(y => /^(19|20)\d\d$/.test(y)), `the bonus is the year: ${r.opts}`);
    await key(); r = await now();
    U.assert(await pts('movie') === '-1,4,0,0' && r.ph === 'done', 'the right year adds 1'); U.assert((await stage()).includes(q.a) && (await stage()).includes('+3 +1 bonus'), 'the answer and the points are shown');
    U.assert(await U.until(async () => (await now()).i === 1, 40, 250), 'the next clue comes by itself');
    await next(1); await p.keyboard.press('z');
    U.assert(await U.until(async () => (await now()).locked.join() === '2', 20, 200), 'not answering in time counts as wrong');
    U.assert(await pts('movie') === '-1,4,-1,0', 'and costs 1: ' + await pts('movie'));
    for (const k of ['m', 'q']) { await p.keyboard.press(k); await key(true); }
    r = await now(); U.assert(r.ph === 'open' && r.locked.length === 3, 'the last team can still try'); await p.keyboard.press('p'); await key();
    r = await now(); U.assert(r.ph === 'bonus' && await pts('movie') === '-2,7,-1,-1', 'and score: ' + await pts('movie'));
    await key(true); U.assert(await pts('movie') === '-2,7,-1,-1' && (await now()).ph === 'done', 'a wrong bonus costs nothing');
    await next(2);
    for (const k of ['q', 'p', 'z']) { await p.keyboard.press(k); await key(true); }
    r = await now(); U.assert(r.ph === 'done' && r.win === null && r.locked.length === 3, 'with one choice left the question ends, so nobody gets it for free');

    // Guess the Star: a clue at a time, from 5 points down to 1
    const up = () => p.locator('.cc.up').count();
    await U.jump(p, 'star', { set: { a: 20, stage: 1 } }); await next(2); U.assert(await U.until(async () => (await now()).st > 1, 40, 100), 'the next clue comes by itself');
    await p.keyboard.press('z'); r = await now(); const left = 6 - r.st;
    U.assert(r.ph === 'buzz' && await up() === r.st && (await stage()).includes(`Worth ${left} point`), `a buzz stops the clues, and the points are for the clues so far: ${r.st} clues, ${left} points`);
    await U.sleep(1200); U.assert(await up() === r.st, 'no clue comes while someone is picking');
    await key(); U.assert(await pts('star') === `0,0,${left},0` && (await now()).ph === 'done' && await up() === 5, 'right scores that much, there is no bonus, and every clue is shown: ' + await pts('star'));
    await next(2); U.assert(await U.until(async () => (await now()).ph === 'done', 80, 100) && await pts('star') === `0,0,${left},0` && (await stage()).includes('Time’s up'), 'after the last clue nobody scores');
    await U.jump(p, 'star', { set: { stage: 30 }, i: 2 }); await next(1);
    await p.evaluate(right => {       // a double click on a buzzer must not answer as well. In one go, so that a slow computer can't come between
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true })); [...document.querySelectorAll('.opt')].find(b => b.textContent.includes(right)).click();
    }, (await U.question(p)).pick);
    U.assert(await p.locator('.opt').count() === 6 && (await now()).ph === 'buzz', 'six choices for a star, and a click right after the buzz is ignored'); await U.sleep(600);
    await p.click(`.opt >> nth=${await U.choice(p)}`);
    U.assert(await pts('star') === `0,0,${left},5` && (await now()).ph === 'done', 'right on the first clue is worth 5: ' + await pts('star'));

    // A phone as a buzzer
    const phone = await U.newPage(browser, { ...devices['iPhone 13'] }, errs, 'phone');
    await phone.goto(U.playerUrl(ctx, await U.roomOf(p))); await phone.waitForSelector('.ptm[data-t="1"]'); await phone.click('.ptm[data-t="1"]');
    await p.click('#b-hold'); await p.click('#b-hold'); await next(2);      // however long the phone took
    await U.until(async () => (await now()).ph === 'open', 40, 100); await phone.waitForSelector('.pbuzz.go'); await phone.click('.pbuzz'); await phone.waitForSelector('.picks .opt'); await U.sleep(700);
    U.assert((await now()).buzz === 1, 'a phone buzzes for its team'); const before = (await pts('star')).split(','), worth = 6 - (await now()).st;
    await phone.click(`.picks .opt >> nth=${await U.choice(p)}`); before[1] = String(+before[1] + worth);
    U.assert(await U.until(async () => await pts('star') === before.join()), 'and answers from the phone: ' + await pts('star'));

    // Guess the Dialogue: 2 points, and a second pick for 1 more. Some lines have none
    await U.jump(p, 'dialogue', { set: { q: 30 }, bonus: [true, false] }); await next(2); await p.keyboard.press('q'); await key(); r = await now(); const d = await U.question(p);
    U.assert(await pts('dialogue') === '2,0,0,0' && r.ph === 'bonus' && r.opts.includes(d.ba) && (await stage()).includes(d.ask), `a right answer scores 2, and asks for more: ${await pts('dialogue')}, ${r.ph}`);
    await key(); U.assert(await pts('dialogue') === '3,0,0,0', 'the second pick adds 1: ' + await pts('dialogue'));
    await next(2); await p.keyboard.press('p'); await key(); U.assert(await pts('dialogue') === '3,2,0,0' && (await now()).ph === 'done', 'a line without a second pick is done: ' + await pts('dialogue'));

    await U.jump(p, 'dialogue', { i: 9 }); await next(1); await p.keyboard.press('z'); await key(); if ((await now()).ph === 'bonus') await key(true);
    await next(1); const s = await U.state(p); U.assert(s.view === 'final', `the last question of the last round leads to the final scores, not ${s.view}`);
    const rows = await p.evaluate(() => [...document.querySelectorAll('.stack tr')].map(r => [...r.children].map(c => c.textContent)));
    U.assert(rows[0].join() === 'Team,Movie,Star,Dialogue,Total' && rows.length === 5, `the table has a column for every round: ${rows[0]}`);
    for (const [name, ...n] of rows.slice(1)) { const t = s.teams.find(x => x.name === name); U.assert(n.join() === [t.s.movie, t.s.star, t.s.dialogue, t.s.movie + t.s.star + t.s.dialogue].join(), `${name} has ${n}`); }
    U.assert((await p.textContent('.win')).includes(rows[1][0]) && rows.slice(2).every((x, i) => +x[4] <= +rows[i + 1][4]), 'the best score wins: ' + rows.slice(1).map(x => x[0] + ' ' + x[4]));
    U.noErrors(errs);
  }
};
