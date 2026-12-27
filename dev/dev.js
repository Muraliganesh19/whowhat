// npm run dev: serves ../site and runs two local relays, so phones and extra tabs can join without the public relays.
const { startServer, startRelay } = require('./lib');
(async () => {
  await startServer(8080);
  await startRelay(8888);
  await startRelay(8889);
  const broker = encodeURIComponent('ws://localhost:8888,ws://localhost:8889');
  console.log('Who What dev server is running.\n');
  console.log(`  Platform home: http://localhost:8080/?broker=${broker}`);
  console.log(`  Trivia Night:  http://localhost:8080/trivia/?broker=${broker}`);
  console.log(`  Trivia player: http://localhost:8080/trivia/?join&broker=${broker}`);
  console.log(`  Math Battle:   http://localhost:8080/math/?broker=${broker}`);
  console.log(`  Fact or Fake:  http://localhost:8080/fact/?broker=${broker}`);
  console.log(`  Who Da Contri: http://localhost:8080/contri/?broker=${broker}`);
  console.log('\n  Without ?broker=… the page uses the real public relays instead.');
  console.log('  To try the Cloudflare room server instead, run: npm run cf:dev');
  console.log('  To play with other devices on your Wi-Fi, run: npm run lan');
  console.log('  Press Ctrl+C to stop.');
})();
