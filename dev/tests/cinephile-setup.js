// The three steps before a game of Cinephile: what to guess, the genre and the players. And what comes of them: any mix of rounds, in any genre.
const U = require('./util');
const LAPTOP = { viewport: { width: 1366, height: 768 } }, TITLES = { movie: 'Guess the Movie', star: 'Guess the Star', dialogue: 'Guess the Dialogue' };
const sideways = p => p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollWidth - s.clientWidth; });
const inSight = async (p, step) => {      // all of it, without scrolling, in the windows of a small laptop, a bigger one and a big screen
  for (const [width, height] of [[1366, 625], [1440, 790], [1920, 940]]) { await p.setViewportSize({ width, height }); const px = await p.evaluate(() => { const s = document.querySelector('#stage'); return s.scrollHeight - s.clientHeight; }); U.assert(px < 2, `step ${step} is ${px}px too high for ${width}x${height}`); }
  await p.setViewportSize(LAPTOP.viewport);
};
const tooLong = (p, g, f) => p.evaluate(([g, f]) => {      // the answers of this round with a word that is wider than the button
  const b = document.querySelector('.opt'), s = b.querySelector('span'), wide = t => { s.textContent = t; return b.scrollWidth > b.clientWidth; }; s.style.overflowWrap = 'normal';
  return CINE.GENRES.find(x => x.id === g)[f].flatMap(q => [q.pick, ...q.o, ...(q.ask ? [q.ba, ...q.bo] : [])]).filter(wide);
}, [g, f]);
const open = async (browser, ctx, errs, label, opts = LAPTOP) => { const p = await U.newPage(browser, opts, errs, label); await p.goto(U.hostUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]'); await p.waitForSelector('.fmt'); return p; };

async function steps(browser, ctx, errs) {
  const p = await open(browser, ctx, errs, 'steps'), bar = () => p.innerText('.gobar'), stage = () => p.innerText('#stage'), on = f => p.getAttribute(`.fmt[data-f=${f}]`, 'aria-pressed');
  U.assert((await p.locator('.fmt b').allTextContents()).join() === 'Guess the Movie,Guess the Star,Guess the Dialogue', 'step 1 offers the three things to guess');
  U.assert(await p.isDisabled('.gobar [data-a=step]') && (await bar()).includes('Pick at least one'), 'it takes at least one: ' + await bar());
  await p.focus('.fmt[data-f=star]'); await p.keyboard.press('Space'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter');
  U.assert(await on('star') === 'true' && await on('movie') === 'true' && await on('dialogue') === 'false', 'with the keyboard too, and the cards keep their place in it');
  U.assert((await bar()).includes('2 rounds, about 17 minutes'), 'it says how long the game will be: ' + await bar());
  await p.click('.fmt[data-f=movie]'); U.assert(await on('movie') === 'false' && (await bar()).includes('1 round, about 10 minutes'), 'a second tap takes one out again: ' + await bar()); await p.click('.fmt[data-f=movie]');
  await inSight(p, 1);

  await p.click('.gobar [data-a=step]'); U.assert((await p.locator('.gt b').allTextContents()).join() === 'Marvel,DC,Bollywood,Hollywood,Anime,Sitcoms', 'step 2 offers the genres'); await inSight(p, 2);
  U.assert(!(await bar()).includes('Next'), 'and waits for one'); await p.click('.gobar [data-a=step]'); U.assert(await on('movie') === 'true', 'Back keeps what was picked'); await p.click('.gobar [data-a=step]');
  await p.click('.gt[data-g=dc]'); await p.waitForSelector('#set-a');
  const badges = await p.locator('.poster .modeb').allTextContents(); U.assert(badges.length === 3 && badges[1].startsWith('Movie + Star') && badges[2].startsWith('DC'), 'step 3 shows what was picked: ' + badges);
  U.assert(await p.locator('[data-set]').count() === 3, 'with the three clocks these rounds have');
  await p.click('.modeb [data-a=step][data-n="2"]'); U.assert(await p.getAttribute('.gt[data-g=dc]', 'aria-pressed') === 'true' && (await bar()).includes('Next: players'), 'Change goes back to that step, and the choice is still there');
  await p.click('.gt[data-g=bollywood]'); await p.fill('#tn0', 'Night Owls'); await p.click('[data-a=start]');
  let s = await U.state(p); U.assert((await stage()).toLowerCase().includes('two rounds, one winner') && (await stage()).includes('Bollywood') && s.genre === 'bollywood', 'the game starts with the genre picked last');
  U.assert((await stage()).includes('If nobody gets it in 20 seconds, or by the last clue about a star, the answer is shown'), 'and the rules say when a question is over: ' + await stage());
  U.assert((await p.locator('#nav span:visible').allTextContents()).join() === 'Rules,Movie,Star,Final', 'the top bar shows the rounds of this game: ' + await p.locator('#nav span:visible').allTextContents());

  // Another genre in the middle of a game is another game, so the page asks first
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight'); await p.keyboard.press('q'); await p.keyboard.press(String(await U.choice(p) + 1));
  await p.click('#nav [data-v=setup]'); U.assert((await bar()).includes('Continue the game'), 'Setup offers to go on'); await p.click('.modeb [data-a=step][data-n="1"]');
  U.assert(await p.isVisible('#modal'), 'changing the rounds of a game that has begun asks first'); await p.click('#modal [data-a=closem]'); s = await U.state(p); U.assert(s.teams[0].s.movie === 3 && s.step === 3, 'Cancel changes nothing');
  await U.sleep(600); await p.click('.modeb [data-a=step][data-n="2"]'); await p.click('#modal [data-a=ok]'); await p.waitForSelector('.gt'); s = await U.state(p);
  U.assert(s.view === 'setup' && s.step === 2 && s.fmts.join() === 'movie,star' && s.teams[0].name === 'Night Owls' && s.teams[0].s.movie === 0 && s.q.movie.ph === 'intro', 'a yes clears the scores, and keeps the players and the rest');
  await p.click('.gt[data-g=anime]'); U.assert(!(await bar()).includes('Continue') && await p.isVisible('[data-a=start]'), 'and then a new game can start'); await p.click('[data-a=start]'); U.assert((await stage()).includes('Anime'), 'in that genre');
  await p.context().close();
}

// A double click, from somebody who is used to those: the second half must not press what has come up under it
async function twice(browser, ctx, errs) {
  const p = await U.newPage(browser, { viewport: { width: 1920, height: 1080 } }, errs, 'double clicks'); await p.goto(U.hostUrl(ctx)); await p.waitForSelector('.home');
  const dbl = async (sel, under) => {
    const b = await p.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.dblclick(x, y);
    U.assert(await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[data-a]')?.dataset.a, [x, y]) === under, `after ${sel} there is a button for "${under}" under the mouse`); return U.state(p);
  };
  let s = await dbl('.mode.lo [data-a=mode][data-m=local]', 'fmt'); U.assert(s.view === 'setup' && s.step === 1 && !s.fmts.length, 'nothing to guess is picked by accident: ' + s.fmts);
  await p.setViewportSize(LAPTOP.viewport); await p.click('.fmt[data-f=movie]'); await p.click('.gobar [data-a=step]');
  s = await dbl('.gt[data-g=marvel]', 'setn'); U.assert(s.genre === 'marvel' && s.step === 3 && s.n === 4 && !s.solo, `and the number of teams stays: ${s.n}`);
  await p.context().close();
}

// Every genre with every kind of round, one round at a time: the first question opens, in words that fit the genre, on a phone and in a small laptop's window
async function everyMix(browser, ctx, errs, genres) {
  const p = await open(browser, ctx, errs, 'every mix'), nav = () => p.locator('#nav span:visible').allTextContents();
  for (const g of genres) for (const f of ['movie', 'star', 'dialogue']) {
    const say = why => `${g}, ${f}: ${why}`, title = g === 'sitcoms' && f === 'movie' ? 'Guess the Show' : TITLES[f];
    await p.goto(U.hostUrl(ctx)); await p.click('.mode.lo [data-a=mode][data-m=local]'); if (await p.isVisible('#modal')) await p.click('#modal [data-a=ok]'); await U.choose(p, [f], g); await U.setClock(p, f === 'star' ? 'stage' : 'q', 60); U.assert(await p.locator('[data-set]').count() === 2, say('only the clocks it needs')); await p.click('[data-a=start]');
    const rules = await p.innerText('#stage'); U.assert(/one round, one winner/i.test(rules) && rules.toLowerCase().includes(title.toLowerCase()) && !/round 1/i.test(rules) && (await nav()).length === 3, say('one round has no number: ' + await nav()));
    await p.keyboard.press('ArrowRight'); if (g === 'anime' && f === 'star') U.assert((await p.innerText('#stage')).includes('the stars are the characters'), say('says who the stars are'));
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('q'); const q = await U.question(p);
    for (const [width, height] of [[360, 640], [1366, 625]]) {
      await p.setViewportSize({ width, height }); U.assert(await sideways(p) <= 0, say(`nothing sticks out sideways at ${width}x${height}`));
      if (width < 400){ const long = await tooLong(p, g, f); U.assert(!long.length, say('every word of an answer fits on its button on a small phone: ' + long)); }
      if (width > 1000) U.assert(await U.hidden(p, '.stat .clk') === 0, say(`the clock is in sight at ${width}x${height}`));
    }
    U.assert((await p.innerText('#stage')).includes(f === 'star' ? q.clue[0] : f === 'dialogue' ? q.clue : q.type), say('shows the question'));
    await p.setViewportSize(LAPTOP.viewport);
  }
  await p.context().close();
}

module.exports = {
  name: 'Cinephile setup: what to guess, the genre, any mix of them, and changing them later',
  async run(browser, ctx) {
    const errs = [];
    await Promise.all([steps(browser, ctx, errs), twice(browser, ctx, errs), everyMix(browser, ctx, errs, ['marvel', 'dc', 'bollywood']), everyMix(browser, ctx, errs, ['hollywood', 'anime', 'sitcoms'])]);
    U.noErrors(errs);
  }
};
