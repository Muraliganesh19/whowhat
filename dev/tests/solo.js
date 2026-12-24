// Solo: no teams to pick. Each player, the one who started the game included, types a name and gets their own seat, score and coins. Also the 4-team limit.
const U = require('./util');
module.exports = {
  name: 'Solo: players join by name, own seats, late joins, removing, 6-player limit; at most 4 teams',
  async run(browser, ctx) {
    const errs = [];
    const host = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'host');
    await host.goto(U.hostUrl(ctx)); await U.sleep(800); await host.click('.mode.on [data-a=mode]'); await U.sleep(200);
    const names = async () => { const s = await U.state(host); return s.teams.slice(0, s.n).map(t => t.name).join(','); };
    const isNames = async want => U.assert(await U.until(async () => await names() === want, 40, 200), `players should be ${want}, got ${await names()}`);
    U.assert((await host.locator('.segb[data-n]').allTextContents()).join() === 'Solo,2 teams,3 teams,4 teams', 'the choices are Solo and 2 to 4 teams');
    await host.fill('#tn0', 'Night Owls'); await host.click('.segb[data-n=solo]'); await isNames('Player 1,Player 2');
    await host.click('.segb[data-n="3"]'); await isNames('Night Owls,Shields,Gamma');                 // team names come back
    await host.click('.segb[data-n=solo]');

    const room = await U.roomOf(host), tabs = await browser.newContext({ viewport: { width: 390, height: 760 } });   // several tabs of one browser are several players
    const open = async () => { const p = await tabs.newPage(); p.on('pageerror', e => errs.push('player: ' + e.message)); await p.goto(U.playerUrl(ctx, room)); U.assert(await U.until(() => p.isVisible('#pname')), 'the player is asked for a name'); return p; };
    const join = async name => { const p = await open(); await p.fill('#pname', name); await p.click('#pnamef [type=submit]'); U.assert(await U.until(() => p.isVisible('.mir')), name + ' gets into the game'); return p; };
    const asha = await join('Asha'); await isNames('Asha,Player 2');
    await host.focus('#set-q'); await host.fill('#set-q', '33');                                       // a join must not disturb what the host is typing
    const ravi = await join('Ravi'); await isNames('Asha,Ravi');
    U.assert(await host.evaluate(() => document.activeElement.id === 'set-q' && document.activeElement.value === '33'), 'the host keeps typing where they were');
    const twin = await join('asha'); await isNames('Asha,Ravi,asha 2');
    U.assert((await host.textContent('[data-seat="1"]')).includes('joined'), 'the host sees who has joined');
    await ravi.reload(); U.assert(await U.until(() => ravi.isVisible('.mir')), 'a reload keeps the seat');
    await ravi.click('[data-p=change]'); await ravi.fill('#pname', 'Ravi K'); await ravi.keyboard.press('Enter'); await isNames('Asha,Ravi K,asha 2');

    await U.setClock(host, 'q', 90); await U.setClock(host, 'a', 60);
    await host.click('text=Start the game'); for (let i = 0; i < 3; i++) await host.keyboard.press('ArrowRight');
    U.assert(await U.until(async () => (await ravi.textContent('.pill')).includes('Buzz')), 'solo players get a buzzer');
    if (!ctx.broker) {                                                                               // a device without a seat can't buzz for someone else
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'buzz', team: 0, k: 'r1:0', id: 'x' } })); await U.sleep(400); ws.close(1000);
      U.assert((await U.state(host)).q.r1.buzz === null, 'a buzz from a device with no seat is ignored');
    }
    const buzzes = async (p, seat) => { await U.until(async () => (await p.textContent('.pill').catch(() => '')).includes('Buzz')); await p.click('.pill'); U.assert(await U.until(async () => (await U.state(host)).q.r1.buzz === seat), 'the buzz counts for the player who pressed'); await p.waitForSelector('.picks .opt'); await U.sleep(700); };
    await buzzes(asha, 0);
    if (!ctx.broker) {                                                                               // and nobody can answer for the player who buzzed
      const ws = new WebSocket(`${ctx.base.replace(/^http/, 'ws')}api/room/${room}/ws?role=player&dev=intruder`); await new Promise(ok => { ws.onopen = ok; });
      ws.send(JSON.stringify({ topic: 'in', m: { t: 'ans', team: 0, k: 'r1:0:buzz', a: await U.choice(host, 'Thor'), id: 'y' } })); await U.sleep(400); ws.close(1000);
      U.assert((await U.state(host)).q.r1.ph === 'buzz', 'an answer from another device is ignored');
    }
    await asha.click(`.picks .opt >> nth=${await U.choice(host, 'Thor', true)}`);
    U.assert(await U.until(async () => (await asha.textContent('.pbar')).includes('You sit this one out')), 'wrong answer: that player sits out');
    const mei = await join('Mei'); await isNames('Asha,Ravi K,asha 2,Mei');                            // joining after the start
    await buzzes(ravi, 1); await ravi.click(`.picks .opt >> nth=${await U.choice(host, 'Thor')}`);
    U.assert(await U.until(async () => (await U.state(host)).q.r1.ph === 'bonus'), 'a right answer goes on to the bonus');
    U.assert((await U.state(host)).teams.slice(0, 4).map(t => t.s.r1).join() === '-1,3,0,0', 'the app scores both answers');

    await host.click('#nav [data-v=setup]'); await host.click('[data-a=dropp][data-i="0"]'); await host.click('[data-a=ok]'); await isNames('Ravi K,asha 2,Mei');
    let s = await U.state(host);
    U.assert(s.teams[0].s.r1 === 3 && s.q.r1.win === 0 && s.q.r1.buzz === 0, 'scores, and whose turn it is, move up with their players');
    U.assert(await U.until(() => asha.isVisible('#pname')), 'a removed player is asked for a name again');
    await U.jump(host, 'r4', { bid: 60 }); await host.keyboard.press('ArrowRight'); await U.sleep(200); await host.keyboard.press('ArrowRight');
    U.assert((await U.state(host)).au.lots.length === 12, '3 players get 12 lots');
    U.assert(await U.until(async () => (await asha.textContent('#pnote')).includes('No free spots')), 'no new players once the auction is dealt');
    U.assert(await U.until(async () => (await mei.textContent('.pill')).includes('Bid 1')), 'players can bid'); await mei.click('.pill');
    U.assert(await U.until(async () => { const b = (await U.state(host)).au.bids[0]; return b && b.t === 2; }), 'the bid counts for the player who pressed');
    if (!ctx.broker) {                                                                               // the room server knows at once that a player left (public relays: after 45 seconds)
      await mei.close(); await U.sleep(400); await asha.fill('#pname', 'mei'); await asha.click('#pnamef [type=submit]');
      U.assert(await U.until(() => asha.isVisible('.mir')), 'typing the same name on another device gets a lost player back in'); await isNames('Ravi K,asha 2,mei');
    }

    await host.click('#nav [data-v=setup]'); await host.click('.segb[data-n="4"]'); await host.click('[data-a=ok]');
    await isNames('Night Owls,Shields,Gamma,Webheads'); s = await U.state(host);
    U.assert(!s.solo && s.au === null && s.teams.every(t => t.s.r1 === 0 && !t.dev), 'switching to teams starts a new game');
    U.assert(await U.until(() => ravi.isVisible('.ptm[data-t="3"]')), 'players then pick a team');

    await host.click('.segb[data-n=solo]'); await isNames('Player 1,Player 2');                        // the person at the game screen plays too
    await host.fill('#myname', 'Zoya'); await host.click('#mename button'); await isNames('Zoya,Player 2');
    U.assert((await host.textContent('[data-seat="0"]')).includes('you'), 'their seat is marked');
    await host.click('text=Start the game'); for (let i = 0; i < 3; i++) await host.keyboard.press('ArrowRight');
    await host.keyboard.press('Space'); await host.keyboard.press(String(await U.choice(host, 'Thor') + 1));
    U.assert((await U.state(host)).teams[0].s.r1 === 3, 'Space buzzes and a number answers for them');

    const local = await U.newPage(browser, { viewport: { width: 1366, height: 768 } }, errs, 'local');
    await local.goto(U.hostUrl(ctx)); await U.sleep(500); await local.click('.mode.lo [data-a=mode]'); await local.click('.segb[data-n=solo]');
    for (let i = 0; i < 4; i++) await local.click('[data-a=addp]');
    U.assert((await U.state(local)).n === 6 && !(await local.isVisible('[data-a=addp]')), 'solo stops at 6 players');
    await local.evaluate(() => { const k = 'marvel-trivia-night-v1', s = JSON.parse(localStorage.getItem(k)); s.solo = false; localStorage.setItem(k, JSON.stringify(s)); });
    await local.reload(); await U.sleep(500); await local.click('.mode.lo [data-a=mode]');
    U.assert((await U.state(local)).n === 4, 'an old save with 6 teams comes back with 4');
    U.noErrors(errs);
  }
};
