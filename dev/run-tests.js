// npm test       plays full games against a local static server and two local MQTT relays (the public-relay setup)
// npm run test:cf plays the same games against local Cloudflare (wrangler dev): static assets plus the room server
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const { startServer, startRelay } = require('./lib');
const CF = process.argv.includes('--cf');
const tests = [require('./tests/platform'), require('./tests/autopilot'), require('./tests/local-game'), require('./tests/online-game'), require('./tests/hidden-heroes'), require('./tests/solo'), require('./tests/math'), require('./tests/regressions'), require('./tests/room-server')]
  .filter(t => !t.cfOnly || CF);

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
  if (CF) {
    const w = await startWrangler(8787);
    ctx = { base: 'http://127.0.0.1:8787/', broker: null };
    stops = [w];
  } else {
    const server = await startServer(8080);
    const relays = [await startRelay(8888), await startRelay(8889)];
    ctx = { base: 'http://localhost:8080/', broker: 'ws://localhost:8888,ws://localhost:8889' };
    stops = [server, ...relays];
  }
  console.log(CF ? 'Testing against local Cloudflare (room server)\n' : 'Testing against local relays\n');
  const browser = await chromium.launch();
  let failed = 0;
  for (const t of tests) {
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
  await Promise.all(stops.map(s => s.close()));
  console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
  process.exit(failed ? 1 : 0);
})();
