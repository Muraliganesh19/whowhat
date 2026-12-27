// Players on their own devices get what is on the game screen and nothing else. An answer, a clue that is still to come or the list of questions must
// never reach a player before its time, not even where only a look into the browser would find it.
const U = require('./util');
module.exports = {
  name: 'Cinephile online: answers and later clues stay off players’ devices until they are shown',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(1000);
    await host.click('.mode.on [data-a=mode]'); await U.choose(host, undefined, 'hollywood'); await host.click('[data-a=you][data-t="1"]');
    for (const [k, v] of [['q', 60], ['a', 60], ['stage', 1]]) await U.setClock(host, k, v);
    const room = await U.roomOf(host), c = await browser.newContext({ viewport: { width: 800, height: 800 } });
    await c.addInitScript(() => {           // record everything the player receives, as it comes in and as the page reads it
      window.__raw = []; window.__msgs = [];
      const d = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage'), parse = JSON.parse;
      Object.defineProperty(WebSocket.prototype, 'onmessage', { configurable: true, get() { return d.get.call(this); },
        set(fn) { this.addEventListener('message', e => { try { window.__raw.push(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); } catch (x) {} }); d.set.call(this, fn); } });
      JSON.parse = (t, ...a) => { const v = parse(t, ...a), m = v && (v.m || v); if (m && m.t === 'state') window.__msgs.push(parse(JSON.stringify(m))); return v; };
    });
    const player = await c.newPage(); player.on('pageerror', e => errs.push('player: ' + e.message));
    await player.goto(U.playerUrl(ctx, room));
    await U.until(() => player.isVisible('.ptm[data-t="0"]')); await player.click('.ptm[data-t="0"]'); await host.click('text=Start the game');

    // Three questions of every round, with a wrong answer in between: every state each of them can be in
    const at = async () => { const s = await U.state(host); return s.q[s.view]; }, asked = {};
    for (const v of ['movie', 'star', 'dialogue']) {
      await U.jump(host, v, { bonus: v === 'star' ? [] : [true, true, false] }); await host.keyboard.press('ArrowRight');
      for (let i = 0; i < 3; i++) {
        await U.sleep(150); await host.keyboard.press('ArrowRight'); if (v === 'star') await U.until(async () => (await at()).st > 2, 60, 50);      // two more clues
        await host.keyboard.press('Space'); await U.sleep(650); await host.keyboard.press(String(await U.choice(host, i === 1) + 1)); await U.sleep(150);
        if (i === 1) { await player.waitForFunction(() => /Buzz/.test((document.querySelector('.pill') || {}).textContent)); await player.click('.pill'); await player.waitForSelector('.picks .opt'); await U.sleep(700); await player.click(`.picks .opt >> nth=${await U.choice(host)}`); await U.until(async () => ['bonus', 'done'].includes((await at()).ph)); }
        if ((await at()).ph === 'bonus') { await U.sleep(700); if (i === 1) { await player.click(`.picks .opt >> nth=${await U.choice(host)}`); await U.until(async () => (await at()).ph === 'done'); } else await host.keyboard.press('1'); }
        await U.sleep(150); U.assert((await at()).ph === 'done', `question ${i + 1} of the ${v} round is done, not ${(await at()).ph}`); if (i < 2) await host.keyboard.press('ArrowRight');
      }
      asked[v] = (await at()).ids;
    }
    await U.sleep(500);
    const { raw, msgs, pools } = await player.evaluate(() => ({ raw: window.__raw.join('\n'), msgs: window.__msgs, pools: CINE.GENRES.find(g => g.id === 'hollywood') }));
    const text = s => JSON.stringify(s).slice(1, -1), clues = q => [].concat(q.clue).filter(x => x.length > 12), phases = {};      // a short clue, such as someone's initials, could be anywhere
    for (const m of msgs) {                 // every message by itself: which question is it about, and how far is that one?
      U.assert(!JSON.stringify(m).includes('"ids"'), 'the list of questions is never sent');
      if (!m.q) continue;
      const v = m.v, ph = m.q.ph, q = pools[v][asked[v][m.q.i]], it = m.q.it, say = why => `${v} ${m.q.i + 1}, ${ph}: ${why}: ${JSON.stringify(it)}`, rest = JSON.stringify({ ...m, ts: 0, b: 0, q: { ...m.q, opts: 0 } });      // all but the choices, and numbers that could look like a year
      (phases[ph] = phases[ph] || new Set()).add(v);
      const shown = ['bonus', 'done'].includes(ph), up = ph === 'done' ? 5 : m.q.st;
      if (['intro', 'ready'].includes(ph)) U.assert(!it.clue || !it.clue.length, say('no clue yet'));
      else if (v === 'star') U.assert(JSON.stringify(it.clue) === JSON.stringify(q.clue.slice(0, up)), say(`only the first ${up} clues`)); else U.assert(it.clue === q.clue, say('the clue'));
      if (!shown) { U.assert(it.a === undefined && it.sub === undefined && it.ask === undefined, say('no answer yet')); for (const s of [q.a, q.pick, q.sub]) if (s && ![].concat(q.clue).some(x => x.includes(s))) U.assert(!rest.includes(text(s)), say(`${s} is in the message`)); }
      if (ph === 'bonus') U.assert(it.a === q.a && it.sub === undefined && !rest.includes(text(q.sub)), say('the answer, but not what the bonus asks'));
      if (['intro', 'ready', 'open'].includes(ph) && !m.q.locked.length) U.assert(!m.q.opts, say('no choices before the first buzz'));
      U.assert(!Object.keys(m.q).some(k => ['pick', 'right', 'ok', 'ba', 'o'].includes(k)) && !Object.keys(it).some(k => ['pick', 'o', 'ba', 'bo', 'key', 'about'].includes(k)), say('nothing says which choice is right'));
    }
    for (const ph of ['ready', 'open', 'buzz', 'done']) U.assert(phases[ph] && phases[ph].size === 3, `the player heard of every round while it was ${ph}`); U.assert(phases.bonus.size === 2, 'and of both bonus picks');
    let later = 0; const been = JSON.stringify(Object.keys(asked).map(v => asked[v].slice(0, 3).map(id => pools[v][id])));      // a clue can be just the name of a movie, and that can be a choice in a question that did come
    for (const v in asked) for (const id of asked[v].slice(3)) for (const s of clues(pools[v][id])) if (!been.includes(text(s))) { later++; U.assert(!raw.includes(text(s)), `a clue of a question that has not come yet was sent: ${s}`); }
    U.assert(later > 20 && raw.length > 5000 && msgs.length > 30, `there was enough to look at: ${msgs.length} messages, ${later} clues`);
    U.noErrors(errs);
  }
};
