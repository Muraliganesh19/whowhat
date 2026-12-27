// npm run lan: starts the same-Wi-Fi server and says, in plain words, what to do next.
import { addresses, vpnOn, insideWsl } from './address.mjs';

const PORTS = [4263, 4264, 4265, 4266, 4267];     // 4263 spells GAME on a phone's number pad
const say = (...lines) => console.log(lines.map(l => l ? '  ' + l : '').join('\n'));

let start;
try { ({ start } = await import('./server.mjs')); } catch (e) {
  // ws is missing, or npm install has not been run since it was added (an older copy that came with another tool is found instead)
  if (e.code !== 'ERR_MODULE_NOT_FOUND' && !/named export|does not provide an export/i.test(e.message)) throw e;
  say('', 'One thing is missing. Run this once, then start again:', '', '    npm install', ''); process.exit(1);
}

// Is Who What itself what answers on this port? Then it is already running, perhaps in another window.
async function isOurs(port) {
  try { const r = await fetch(`http://localhost:${port}/api/health`, { signal: AbortSignal.timeout(1500) }); return Array.isArray((await r.json()).lan); } catch (e) { return false; }
}

const wanted = Number(process.env.PORT) || 0, clock = () => new Date().toTimeString().slice(0, 5);
let server;
for (const port of wanted ? [wanted] : PORTS) {
  try { server = await start({ port, onGuest: ip => say(`${clock()}  ${ip} opened the game`) }); break; } catch (e) {
    if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e;
    if (await isOurs(port)) { say('', 'Who What is already running on this computer. Open this:', '', `    http://localhost:${port}`, ''); process.exit(0); }
    if (!wanted) say(`(Another program is using port ${port}, so trying the next one.)`);
  }
}
if (!server) {
  say('', wanted ? `Port ${wanted} is being used by another program. Pick another number, or leave PORT out.` : 'Could not find a free port. Close other servers and start again, or choose one: ' + (process.platform === 'win32' ? '$env:PORT=5050; npm run lan' : 'PORT=5050 npm run lan'), '');
  process.exit(1);
}

const [first] = await addresses();
say('', 'Who What is running on this computer.', '',
  'On this computer, open:', '', `    http://localhost:${server.port}`, '');
if (first) say('Pick a game, then Local, then "Own devices". Everyone on the same Wi-Fi scans the', 'QR code it shows, or opens this and types the room code:', '', `    http://${first.ip}:${server.port}`, '');
else say('This computer is not on Wi-Fi or any other network right now, so other devices', 'can\'t join yet. Connect it, then reload the game page. No need to restart this.', '');
say('Keep this window open and the computer awake while you play. Ctrl+C stops it.', '');
if (first) say('If a phone can\'t open it: is it on the same Wi-Fi, not mobile data or a guest network?');
if (process.platform === 'win32') say('If Windows asks about Node.js and the network, choose Allow.');
if (process.platform === 'darwin') say('If your Mac asks whether node may accept connections, choose Allow.');
if (vpnOn()) say('A VPN is on. If phones can\'t get in, turn it off or let it allow the local network.');
if (insideWsl()) say('This runs inside WSL, where phones usually can\'t reach it. Run it from Windows PowerShell instead.');
say('');

let stopping = false;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, async () => {
  if (stopping) process.exit(0);
  stopping = true; say('', 'Stopped. A game in progress is saved in the browser, and carries on when you start this again.', '');
  setTimeout(() => process.exit(0), 2000);                          // whatever a device does, Ctrl+C stops it
  await server.close(); process.exit(0);
});
