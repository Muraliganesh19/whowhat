// npm run dev: serves ../site and runs two local relays, so phones and extra tabs can join without the public relays.
const { startServer, startRelay } = require('./lib');
(async () => {
  await startServer(8080);
  await startRelay(8888);
  await startRelay(8889);
  const broker = encodeURIComponent('ws://localhost:8888,ws://localhost:8889');
  console.log('Who What dev server is running.\n');
  console.log(`  Host screen:   http://localhost:8080/?broker=${broker}`);
  console.log(`  Player page:   http://localhost:8080/?join&broker=${broker}`);
  console.log('\n  Without ?broker=… the page uses the real public relays instead.');
  console.log('  Press Ctrl+C to stop.');
})();
