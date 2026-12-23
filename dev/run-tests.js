// npm test: starts the server and relays, then plays full games in a headless browser.
const { chromium } = require('playwright');
const { startServer, startRelay } = require('./lib');
const tests = [require('./tests/local-game'), require('./tests/online-game'), require('./tests/hidden-heroes'), require('./tests/regressions')];

(async () => {
  const server = await startServer(8080);
  const relays = [await startRelay(8888), await startRelay(8889)];
  const ctx = { base: 'http://localhost:8080/', broker: 'ws://localhost:8888,ws://localhost:8889' };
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
  await Promise.all([server.close(), ...relays.map(r => r.close())]);
  console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
  process.exit(failed ? 1 : 0);
})();
