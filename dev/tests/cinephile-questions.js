// The questions of Cinephile, without a browser: every genre is complete, no question has two right answers or gives its own answer away, and a round picks well.
const CINE = require('../../site/cinephile/questions.js');
const { assert } = require('./util');
const FORMATS = { movie: { least: 20, wrong: 3 }, star: { least: 16, wrong: 5 }, dialogue: { least: 20, wrong: 3 } };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const initials = name => name.replace(/ \([^)]*\)$/, '').replace(/ Jr\.$/, '').split(/[ -]/).map(w => w[0]).join('');

module.exports = {
  name: 'Cinephile questions: every genre is complete, one right answer each, and games don’t repeat them',
  async run() {
    const wrong = [], check = (ok, msg) => { if (!ok) wrong.push(msg); }, keys = new Set();
    assert(CINE.GENRES.map(g => g.name).join() === 'Marvel,DC,Bollywood,Hollywood,Anime,Sitcoms', 'the genres are ' + CINE.GENRES.map(g => g.name));
    for (const g of CINE.GENRES) {
      check(g.icon && /^#[0-9a-f]{6}$/.test(g.col) && g.blurb && g.labels.length === 5 && g.labels.every(Boolean), `${g.name} has an icon, a colour, a line of text and 5 clue labels`);
      for (const [f, { least, wrong: n }] of Object.entries(FORMATS)) {
        check(g[f].length >= least, `${g.name} has ${g[f].length} questions for ${f}, and needs ${least}`);
        for (const q of g[f]) {
          const at = `${g.name}, ${f}, ${q.about} (${[].concat(q.clue)[0]})`, choices = [q.pick, ...q.o], clues = [].concat(q.clue);
          check(!keys.has(f + q.key), `${at}: twice in the list`); keys.add(f + q.key);
          check(q.o.length === n && new Set(choices.map(plain)).size === n + 1, `${at}: ${n + 1} different choices, not ${choices.join(' / ')}`);
          check(choices.every(c => c.length <= 80 && !/undefined/.test(c)), `${at}: a choice is too long or has no year: ${choices.join(' / ')}`);
          check(!/undefined/.test(q.a + q.sub) && q.a.length <= 80 && q.sub.length <= 80, `${at}: the answer is too long or has no year: ${q.a} / ${q.sub}`);
          check(clues.every(c => c && c.length <= 130), `${at}: a clue is empty or too long`);
          check(!/[—–]/.test(JSON.stringify(q)), `${at}: has a long dash`);
          if (q.ask) {
            const extra = f === 'movie' ? CINE.years(q.ba) : [q.ba, ...q.bo];
            check(extra.length === 4 && new Set(extra.map(plain)).size === 4 && extra.includes(q.ba) && extra.every(c => c.length <= 80 && !/undefined/.test(c)), `${at}: 4 different bonus choices, not ${extra.join(' / ')}`);
            // The first answer is on screen during the second pick. A name that is in both, such as Thor and Thor: Ragnarok, has to be in a wrong choice as well
            const low = x => x.toLowerCase(), both = low(q.a).split(/[^\p{L}]+/u).filter(w => w.length > 3 && q.bo.length && low(q.ba).includes(w));
            check(!q.a.includes(q.sub) && (!both.length || q.bo.some(o => both.some(w => low(o).includes(w)))), `${at}: the first answer, ${q.a}, gives the second pick away: ${q.ba}. Ask in the other order, for the end of the line, or leave the second pick out`);
          } else check(!q.bo, `${at}: bonus choices without a bonus question`);
          for (const a of [q.pick, q.ba]) if (a) check(!clues.some(c => ` ${plain(c)} `.includes(` ${plain(a.replace(/ \(\d[^)]*\)$/, ''))} `)), `${at}: the clue has the answer in it: ${a}`);
          if (q.kind === 'plot') check(q.clue.split(' ').length === 3, `${at}: a 3-word plot has 3 words`);
          if (q.kind === 'place') check(q.clue.endsWith(', ' + parseInt(q.sub)) && !q.ask, `${at}: the clue has the year of the movie, ${q.sub}, and no bonus for it`);
          if (q.kind === 'emoji') check(!/[a-z]/i.test(q.clue) && !/[\u{1F1E6}-\u{1F1FF}]/u.test(q.clue), `${at}: only emoji, and no flags (Windows shows those as letters)`);
          if (f === 'star') {
            check(clues.length === 5 && clues[4] === initials(q.a).split('').join('. ') + '.', `${at}: 4 clues, then the initials, not ${clues[4]}`);
            for (const o of q.o) check(initials(o) !== initials(q.a), `${at}: ${o} has the same initials`);
          }
        }
        check(new Set(g[f].map(q => f === 'dialogue' ? q.about : q.key)).size >= CINE.COUNT[f], `${g.name}, ${f}: a round needs ${CINE.COUNT[f]} different ones`);
        // Game after game in one browser: nothing twice in a game, and nothing again before everything was played
        for (let go = 0; go < 20; go++) {
          let seen = []; const had = new Set();
          for (let game = 1; game <= 6; game++) {
            const ids = CINE.draw(g, f, seen), items = ids.map(i => g[f][i]);
            check(ids.length === CINE.COUNT[f] && new Set(ids).size === ids.length && items.every(Boolean), `${g.name}, ${f}: a round has ${CINE.COUNT[f]} different questions, not ${ids}`);
            check(ids.filter(i => !had.has(i)).length === Math.min(CINE.COUNT[f], g[f].length - had.size), `${g.name}, ${f}: game ${game} repeats a question while there are new ones`);
            const most = Math.max(...items.map(q => items.filter(x => x.about === q.about).length));      // about the same movie or star
            check(most <= (f === 'dialogue' && game > 1 ? 2 : 1) || game > 2, `${g.name}, ${f}: ${most} questions about the same one in game ${game}`);
            ids.forEach(i => had.add(i)); seen = seen.filter(k => !items.some(q => q.key === k)).concat(items.map(q => q.key));
          }
          check(had.size === g[f].length, `${g.name}, ${f}: after 6 games ${g[f].length - had.size} questions never came up`);
        }
      }
    }
    for (const y of [1942, 2024, new Date().getFullYear()]) for (let i = 0; i < 50; i++) {
      const list = CINE.years(y);
      check(list.length === 4 && list.includes(String(y)) && list.every((x, k) => !k || +x === +list[k - 1] + 1) && +list[3] <= new Date().getFullYear(), `4 years in a row with ${y}, none in the future: ${list}`);
    }
    const all = [...new Set(wrong)];
    assert(!all.length, `${all.length} thing(s) to fix: ${all.slice(0, 40).join(' | ')}`);
  }
};
