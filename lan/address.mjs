// Which address can phones use to reach this computer?
// A computer often has several: Wi-Fi, a cable, and made-up ones from Docker, virtual machines and VPNs, which no phone can
// reach. This puts them in order, best guess first. It is worked out again on every request, because Wi-Fi can change.
import os from 'node:os';
import dgram from 'node:dgram';

// How made-up network adapters are called on Linux, macOS and Windows, and the hardware addresses they use.
const MADE_UP = new RegExp([
  '^(docker|br-|veth|virbr|vmnet|vboxnet|vnet|podman|cni|flannel|cali|cbr|lxc|lxd|incus|vnic|vmenet)',             // containers and virtual machines
  '^(tun|tap|utun|wg|ppp|ipsec|zt|feth|tailscale|nordlynx|proton|mullvad|cscotun|gpd|warp|cloudflarewarp)',          // VPNs
  '^(awdl|llw|anpi|gif|stf|bridge\\d|dummy|ifb|loopback)',                                                         // the system's own
  'vethernet|virtualbox|vmware|hyper-v|wsl|docker|vpn|tailscale|zerotier|wireguard|wintun|tap-|hamachi|npcap|bluetooth'   // Windows names
].join('|'), 'i');
const MADE_UP_MAC = /^(00:50:56|00:0c:29|00:05:69|0a:00:27|00:15:5d|00:1c:42|02:42|00:ff|00:05:9a|02:50:41|00:09:0f|00:00:00:00:00:00)/i;   // VMware ×3, VirtualBox, Hyper-V, Parallels, Docker, then VPNs: OpenVPN, Cisco, GlobalProtect, Fortinet, and none
const VPN = /^(tun|tap|utun|wg|ppp|ipsec|zt|tailscale|nordlynx|proton|mullvad|cscotun|gpd|warp|cloudflarewarp)|vpn|tailscale|zerotier|wireguard|wintun|tap-|nordlynx/i;
const WIFI = /^(wl|wi-?fi|airport)|wireless|wi-fi/i;

// This computer sharing its own connection, as Windows and macOS do it. The adapter looks made up, but phones do connect to it.
const hotspot = (name, ip) => ip === '192.168.137.1' || (/^bridge\d+$/.test(name) && /^192\.168\.[2-9]\.1$/.test(ip));

// interfaces: what os.networkInterfaces() returns. routed: the address this computer goes to the internet with, if any.
// Returns [{ name, ip, wifi }], best first, and [] when there is no network at all.
export function rank(interfaces, routed = '') {
  const found = [];
  for (const [name, list] of Object.entries(interfaces)) for (const a of list || []) {
    if (a.internal || a.family !== 'IPv4') continue;
    const wifi = WIFI.test(name), out = a.address === routed;
    const fake = !hotspot(name, a.address) && (MADE_UP.test(name) || MADE_UP_MAC.test(a.mac || '') || a.netmask === '255.255.255.255');
    // Phones are on Wi-Fi, so Wi-Fi comes before a cable. 169.254 means the network never gave this computer an address.
    const rank = fake ? (out && !VPN.test(name) ? 7 : 9) : /^169\.254\./.test(a.address) ? 8 : hotspot(name, a.address) ? 2 : (wifi ? 0 : 3) + (out ? 0 : 1);
    found.push({ name, ip: a.address, wifi, rank });
  }
  found.sort((a, b) => a.rank - b.rank);
  const real = found.filter(x => x.rank < 7);
  return (real.length ? real : found.filter(x => x.rank < 9)).map(({ rank, ...x }) => x);       // 7: looks made up, but it is the way out, as with a Hyper-V switch
}

// Connecting a UDP socket sends nothing. It only makes the system choose which of its addresses it would use.
// 192.0.2.1 is an address reserved for examples, so it never belongs to anyone.
const routedIp = () => new Promise(ok => {
  const s = dgram.createSocket('udp4'), done = ip => { try { s.close(); } catch (e) {} ok(ip); };
  s.on('error', () => done(''));
  try { s.connect(9, '192.0.2.1', () => { let ip = ''; try { ip = s.address().address; } catch (e) {} done(ip); }); } catch (e) { done(''); }
});

const interfaces = () => { try { return os.networkInterfaces(); } catch (e) { return {}; } };
export const addresses = async () => rank(interfaces(), await routedIp());

// Things worth telling someone whose phone can't connect.
export const vpnOn = (all = interfaces()) => Object.entries(all).some(([name, list]) => VPN.test(name) && (list || []).some(a => a.family === 'IPv4'));
export const insideWsl = () => process.platform === 'linux' && /microsoft/i.test(os.release());
