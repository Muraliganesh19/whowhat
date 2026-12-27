// npm test           plays full games against a local static server and two local MQTT relays (the public-relay setup)
// npm run test:cf    plays the same games against local Cloudflare (wrangler dev): static assets plus the room server
// npm run test:lan   and once more against the same-Wi-Fi server, the one that npm run lan starts
// Names after that run only those tests: npm test -- math solo
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const { startServer, startRelay } = require('./lib');
const KIND = process.argv.includes('--cf') ? 'cf' : process.argv.includes('--lan') ? 'lan' : 'relay';
const picked = process.argv.slice(2).filter(a => !a.startsWith('--'));
const names = ['platform', 'flow', 'cinephile-questions', 'cinephile-setup', 'autopilot', 'local-game', 'online-game', 'no-spoilers', 'solo', 'math', 'math-one-screen', 'fact', 'fact-one-screen', 'contri', 'contri-one-screen', 'hawa', 'hawa-one-screen', 'wifi', 'regressions', 'room-rules', 'room-server', 'lan-server'];
const tests = names.filter(n => !picked.length || picked.includes(n)).map(n => require('./tests/' + n)).filter(t => !t.only || t.only.includes(KIND));     // only: the servers a test is for
const unknown = picked.filter(n => !names.includes(n));
if (unknown.length || !tests.length) { console.log(unknown.length ? `No test is called ${unknown.join(' or ')}. There are: ${names.join(', ')}` : `${picked.join(' and ')} only runs with ${require('./tests/' + picked[0]).only.map(k => 'npm run test:' + k).join(' or ')}`); process.exit(1); }
const AT_ONCE = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2)));     // each in a browser of its own, and with its own rooms

async function startWrangler(port) {
  const root = path.join(__dirname, '..');
  const win = process.platform === 'win32';
  const child = spawn(win ? 'npx.cmd' : 'npx', ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], {
    cwd: root, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'], detached: !win, shell: win
  });
  let log = '';
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/api/health`); if (r.ok) break; } catch (e) {}
    if (i === 119) throw new Error('wrangler dev did not start:\n' + log.slice(-2000));
    await new Promise(r => setTimeout(r, 500));
  }
  return { close: async () => { try { win ? child.kill() : process.kill(-child.pid, 'SIGTERM'); } catch (e) {} } };
}

(async () => {
  let ctx, stops;
  if (KIND === 'cf') {
    const w = await startWrangler(8787);
    ctx = { kind: KIND, base: 'http://127.0.0.1:8787/', broker: null };
    stops = [w];
  } else if (KIND === 'lan') {
    const { start } = await import('../lan/server.mjs');
    ctx = { kind: KIND, base: 'http://localhost:8790/', broker: null };
    stops = [await start({ port: 8790 })];
  } else {
    const server = await startServer(8080);
    const relays = [await startRelay(8888), await startRelay(8889)];
    ctx = { kind: KIND, base: 'http://localhost:8080/', broker: 'ws://localhost:8888,ws://localhost:8889' };
    stops = [server, ...relays];
  }
  console.log({ cf: 'Testing against local Cloudflare (room server)\n', lan: 'Testing against the same-Wi-Fi server\n', relay: 'Testing against local relays\n' }[KIND]);
  let failed = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    const browser = await chromium.launch();
    for (let t; (t = tests.shift());) {
      const t0 = Date.now();
      try {
        await t.run(browser, ctx);
        console.log(`PASS  ${t.name}  (${Math.round((Date.now() - t0) / 1000)}s)`);
      } catch (e) {
        failed++;
        console.log(`FAIL  ${t.name}\n      ${e.message.split('\n')[0]}`);
      }
    }
    await browser.close();
  }));
  await Promise.all(stops.map(s => s.close()));
  console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
  process.exit(failed ? 1 : 0);
})();
