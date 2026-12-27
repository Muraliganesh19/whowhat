// What every Who What game shares: small helpers, sound, room codes, both ways to reach other players
// (the Cloudflare room server and the public relays), QR codes, dialogs and confetti.
// A plain script with no build step: load it before the game's own <script>. Nothing here knows about any one game's rules.

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const TOUCH = matchMedia('(hover:none) and (pointer:coarse)').matches;      // a phone or a tablet, so no keyboard to press
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const plural = (n,w) => `${n} ${w}${n===1?'':'s'}`;
const attrs = d => Object.entries(d||{}).map(([k,v])=>` data-${k}="${esc(v)}"`).join('');
const btn = (a,label,cls='',key='',d) => `<button class="btn ${cls}" data-a="${a}"${attrs(d)}>${label}${key?`<kbd>${key}</kbd>`:''}</button>`;
const burstPts = (() => { const p=[]; for (let i=0;i<32;i++){ const o=i%2, a=Math.PI*i/16; p.push((80+(o?58:78)*Math.cos(a)).toFixed(1)+','+(50+(o?33:48)*Math.sin(a)).toFixed(1)); } return p.join(' '); })();
const burst = (text,color) => { const L=String(text).length; return `<div class="burst${L>15?' xs':L>9?' s':''}"><svg viewBox="0 0 160 100" aria-hidden="true"><polygon points="${burstPts}" fill="${color}" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg><span>${String(text).split(' ').map(w=>`<span class="nw">${esc(w)}</span>`).join(' ')}</span></div>`; };

/* ---------- sound ---------- */
let ac=null, muted=false;
function unlockAudio(){
  if (!ac){ try { ac=new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ ac=null; } }
  if (ac && ac.state==='suspended') ac.resume().catch(()=>{});
}
function tone(f,dur,type='square',vol=.15,when=0,to){
  if (!ac || muted) return;
  try {
    const t0=ac.currentTime+when, o=ac.createOscillator(), g=ac.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t0); if (to) o.frequency.exponentialRampToValueAtTime(to,t0+dur);
    g.gain.setValueAtTime(vol,t0); g.gain.exponentialRampToValueAtTime(.001,t0+dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0+dur+.02);
  } catch(e) {}
}
const SFX = {
  buzz:t=>{ const f=[330,392,440,523,587,659][t]||440; tone(f,.4,'square',.16); tone(f*1.5,.4,'square',.07); },
  right:()=>{ tone(523,.12,'triangle',.22); tone(659,.12,'triangle',.22,.12); tone(784,.3,'triangle',.22,.24); },
  wrong:()=>tone(190,.5,'sawtooth',.14,0,90),
  tick:()=>tone(1000,.05,'sine',.1),
  end:()=>{ tone(440,.15,'square',.12); tone(330,.35,'square',.12,.15); },
  flip:()=>tone(600,.07,'triangle',.12,0,950),
  fanfare:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.32,'triangle',.18,i*.14))
};

/* ---------- phones: a tiny MQTT-over-WebSocket client ----------
   Some hosts, like Netlify, only serve files, so there phones and the big screen talk through
   free public MQTT relays. Two relays are used at once; messages carry
   an id so a copy that arrives twice is handled once. */
function mqttClient(url, cid, subs, onMsg, onState){
  let ws=null, buf=new Uint8Array(0), ping=0, alive=false, closed=false, wait=1000, timer=0, rx=0;
  const send = d => { try { if (ws && ws.readyState===1){ ws.send(d); return true; } } catch(e){} return false; };
  const down = () => { clearInterval(ping); if (alive){ alive=false; onState(); } };
  function later(){ if (closed) return; clearTimeout(timer); timer=setTimeout(open,wait); wait=Math.min(wait*2,15000); }
  function open(){
    clearTimeout(timer); if (closed) return;
    let sock; try { sock=new WebSocket(url,'mqtt'); } catch(e){ later(); return; }
    ws=sock; sock.binaryType='arraybuffer'; buf=new Uint8Array(0);
    sock.onopen=()=>send(mPkt(0x10,[...mStr('MQTT'),4,2,0,60,...mStr(cid)]));
    sock.onmessage=e=>{ if (sock!==ws) return; rx=Date.now(); const d=new Uint8Array(e.data), n=new Uint8Array(buf.length+d.length); n.set(buf); n.set(d,buf.length); buf=n; parse(); };
    sock.onclose=()=>{ if (sock!==ws) return; ws=null; down(); later(); };
    sock.onerror=()=>{};
  }
  function parse(){
    while (buf.length>=2){
      let i=1, mul=1, rl=0, b;
      do { if (i>=buf.length) return; b=buf[i++]; rl+=(b&127)*mul; mul*=128; } while (b&128);
      if (buf.length<i+rl) return;
      const h=buf[0], body=buf.slice(i,i+rl); buf=buf.slice(i+rl);
      const type=h>>4;
      if (type===2){
        if (body[1]!==0){ try { ws.close(); } catch(e){} return; }
        alive=true; wait=1000;
        send(mPkt(0x82,[0,1,...subs.flatMap(t=>[...mStr(t),0])]));
        clearInterval(ping);
        ping=setInterval(()=>{
          if (Date.now()-rx>70000){ const old=ws; ws=null; try { old && old.close(); } catch(e){} down(); later(); return; }
          send(new Uint8Array([0xC0,0]));
        },25000);
        onState();
      } else if (type===3){
        const tl=(body[0]<<8)|body[1]; let p=2+tl; if ((h>>1)&3) p+=2;
        onMsg(TD.decode(body.subarray(2,2+tl)), TD.decode(body.subarray(p)));
      }
    }
  }
  open();
  return {
    get alive(){ return alive; },
    pub(topic,text,retain){ if (!alive) return false; const t=mStr(topic), p=TE.encode(text), body=new Uint8Array(t.length+p.length); body.set(t); body.set(p,t.length); return send(mPkt(0x30|(retain?1:0),body)); },
    kick(){ if (!closed && !ws){ wait=1000; open(); } },
    close(){ closed=true; clearTimeout(timer); const old=ws; ws=null; down(); try { old && old.close(); } catch(e){} }
  };
}
const QS = new URLSearchParams(location.search);
const PHONE = QS.has('room') || QS.has('join');
const HOSTED = /^https?:$/.test(location.protocol) && !window.claude && !/claude/i.test(location.hostname);
const BROKERS = QS.get('broker') ? QS.get('broker').split(',') : ['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const TE = new TextEncoder(), TD = new TextDecoder();
const mStr = s => { const b=TE.encode(s); return [b.length>>8, b.length&255, ...b]; };
const mLen = n => { const o=[]; do { let d=n%128; n=Math.floor(n/128); if (n>0) d|=128; o.push(d); } while (n>0); return o; };
const mPkt = (h,body) => { const head=[h,...mLen(body.length)], out=new Uint8Array(head.length+body.length); out.set(head); out.set(body,head.length); return out; };
const rid = () => Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const BOOT = rid();       // this load of the page. It goes along with a game's state, so that players notice when the game screen has been reloaded and say that they are still there
const safeC = c => /^#[0-9a-f]{3,8}$/i.test(String(c)) ? c : '#cccccc';
function relay(room, subs, onMsg, onStatus){
  const base=`mtn-trivia/v1/${room}/`, cid='mtn'+rid(), seen=new Map();
  const got=(topic,text)=>{
    let m; try { m=JSON.parse(text); } catch(e){ return; }
    if (!m || typeof m!=='object' || !m.id || seen.has(m.id)) return;
    seen.set(m.id,Date.now());
    if (seen.size>400){ const cut=Date.now()-120000; for (const [k,v] of seen){ if (v>=cut) break; seen.delete(k); } }      // the oldest come first
    onMsg(topic.slice(base.length), m);
  };
  const cl=BROKERS.map((u,k)=>mqttClient(u, cid+'_'+k, subs.map(x=>base+x), got, ()=>onStatus(cl.filter(c=>c.alive).length)));
  const vis=()=>{ if (document.visibilityState==='visible') cl.forEach(c=>c.kick()); };
  document.addEventListener('visibilitychange',vis);
  return {
    pub(topic,m,retain){ m.id=rid(); const t=JSON.stringify(m); cl.forEach(c=>c.pub(base+topic,t,retain)); },
    close(){ document.removeEventListener('visibilitychange',vis); cl.forEach(c=>c.close()); }
  };
}

/* ---------- room servers ----------
   Two servers have rooms: Cloudflare (worker/index.js), and the same-Wi-Fi server that "npm run lan" starts on someone's own computer
   (lan/server.mjs). They answer /api/health, and then the page talks to them instead of the public MQTT relays. Same interface as relay(). */
let CF = null;     // null until detected, then true (a room server) or false (public relays)
let LAN = null;    // only with the same-Wi-Fi server: the addresses of its computer, best one first. It tells them to that computer alone, so elsewhere this is []
let ROOMS = '';    // where the rooms are, when that isn't where this page came from
const LAN_PORT = 4263;
// Does the server at this address have rooms? Its answer, or null for no. Without a real answer: undefined when nothing came back in time, false when it's too busy or something broke
async function health(at,ms){
  const c=new AbortController(), t=setTimeout(()=>c.abort(),ms);
  try { const r=await fetch(at+'/api/health',{cache:'no-store', redirect:'manual', signal:c.signal}); if (r.status===429 || r.status>=500) return false; const j=r.ok ? await r.json() : null; return j && j.rooms ? j : null; }
  catch(e){ return e.name==='SyntaxError' ? null : undefined; } finally { clearTimeout(t); }
}
async function detectCF(){
  if (!HOSTED || QS.get('broker')) return false;
  // The server this page came from does answer, if only with "not found". So being slow doesn't count as a no: this page would go to the relays, and everybody else would be in the room.
  // A busy one is asked four times. If it still has no answer, its rooms don't work for anybody, and the relays do.
  let j; for (let w=1000, busy=0; (j=await health('',15000))===undefined || (j===false && ++busy<4); w=Math.min(w*2,8000)) await new Promise(ok=>setTimeout(ok,w));
  if (!j && NEAR && location.protocol==='http:'){      // VS Code's Live Server only has the files. The same-Wi-Fi server may be running next to it, and then its rooms do
    const at=location.hostname+':'+LAN_PORT; j=await health('http://'+at,4000); if (j) ROOMS=at;
  }
  if (j && Array.isArray(j.lan)) LAN=j.lan.map(cleanHost).filter(Boolean).slice(0,6);
  return !!j;
}
const netLine = (cf,up) => CF===null ? 'Connecting…' : cf ? (up ? (!LAN ? 'Connected to the Who What game server.' : LOOP || LAN.length ? 'Connected. The game server is on this computer.' : 'Connected to the game server on your Wi-Fi.') : 'Connecting to the game server…') : up ? `Connected to ${up} of ${BROKERS.length} relay servers.` : 'Connecting to the relay servers…';
function cfRelay(room, role, onMsg, onStatus, opts={}){
  let ws=null, closed=false, wait=1000, timer=0, ping=0, asked=false, up=false;
  const status = v => { if (up!==v){ up=v; onStatus(v?1:0); } };
  // The other end is gone. Don't wait for the browser to notice: on a dead connection that can take minutes.
  const drop = () => { const o=ws; ws=null; clearInterval(ping); status(false); try { o.close(); } catch(e){} later(); };
  const url = () => { const q=new URLSearchParams({role}); if (opts.key) q.set('key',opts.key()); if (opts.dev) q.set('dev',opts.dev()); return `${location.protocol==='https:'?'wss':'ws'}://${ROOMS||location.host}/api/room/${room}/ws?${q}`; };
  function later(){ if (closed) return; clearTimeout(timer); timer=setTimeout(open,wait); wait=Math.min(wait*2,LAN?4000:15000); }
  function open(){
    clearTimeout(timer); if (closed) return;
    let sock; try { sock=new WebSocket(url()); } catch(e){ later(); return; }
    ws=sock; setTimeout(()=>{ if (sock===ws && sock.readyState===0) drop(); }, LAN?5000:15000);
    sock.onopen=()=>{ if (sock!==ws) return; wait=1000; asked=false; status(true);
      clearInterval(ping);
      // 'ping' is answered by Cloudflare without waking the room, so an idle room costs nothing
      ping=setInterval(()=>{ if (asked){ drop(); return; } asked=true; try { sock.send('ping'); } catch(e){} }, LAN?5000:30000); };
    sock.onmessage=e=>{ if (sock!==ws) return; asked=false; if (e.data==='pong') return;
      let x; try { x=JSON.parse(e.data); } catch(err){ return; }
      if (x && typeof x.topic==='string' && x.m && typeof x.m==='object') onMsg(x.topic, x.m); };
    sock.onclose=e=>{ if (sock!==ws) return; ws=null; clearInterval(ping); status(false);
      if (e.code===4003){ closed=true; quiet(); if (opts.onTaken) opts.onTaken(); return; }
      later(); };
    sock.onerror=()=>{};
  }
  const vis=()=>{ if (document.visibilityState==='visible' && !ws && !closed){ wait=1000; open(); } };
  const quiet=()=>{ document.removeEventListener('visibilitychange',vis); removeEventListener('online',vis); };
  document.addEventListener('visibilitychange',vis); addEventListener('online',vis);
  open();
  return {
    cf:true,
    pub(topic,m){ m.id=m.id||rid(); if (ws && ws.readyState===1){ try { ws.send(JSON.stringify({topic,m})); } catch(e){} } },
    close(){ closed=true; clearTimeout(timer); clearInterval(ping); quiet(); const o=ws; ws=null; try { o && o.close(1000); } catch(e){} }
  };
}

/* ---------- room codes ----------
   The first letter of a room code says which game it belongs to, so any join box can send a player to the
   right page. Cinephile has every letter that isn't listed here. */
const ROOM_GAMES = {M:'math', F:'fact', C:'contri', H:'hawa'};
const gameOf = code => ROOM_GAMES[code[0]] || 'cinephile';
const cleanCode = v => String(v||'').toUpperCase().replace(/[^A-Z]/g,'');
// A player's name, typed here or sent by their device: on one line, at most 18 long, and without characters that nobody sees or that turn the
// text around. Two of those stay, because some scripts and emoji are written with them.
const UNSEEN = /(?![\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}]/gu;
const cleanName = v => String(v==null?'':v).replace(/\s+/g,' ').replace(UNSEEN,'').trim().slice(0,18).replace(UNSEEN,'').trim();
function newRoom(game){
  const L=[...'ABCDEFGHJKLMNPQRSTUVWXYZ'], pick=a=>a[Math.floor(Math.random()*a.length)];
  return pick(L.filter(c=>gameOf(c)===game))+pick(L)+pick(L)+pick(L);
}
const brokerQ = () => QS.get('broker') ? '&broker='+encodeURIComponent(QS.get('broker')) : '';   // local dev relays, see dev/
const roomPath = code => gameOf(code)+'/index.html?room='+code+brokerQ();                          // from the site's own folder
function otherGame(code,game){ if (gameOf(code)===game) return false; location.replace('../'+roomPath(code)); return true; }

/* ---------- players ---------- */
// Two tabs in one browser are two players, so a tab whose id is already in use gets a new one. A reload keeps its id.
async function pickDev(){
  let id='', mine=false;
  try { id=sessionStorage.getItem('mtn-dev')||''; mine=!!id; id=id||localStorage.getItem('mtn-dev')||''; } catch(e){}
  id=id||rid();
  // Browsers only have navigator.locks on https and on localhost. At a plain Wi-Fi address the tabs ask each other: whoever has the id says no, and
  // of two tabs that ask at the same moment the higher number gets it.
  const hold = navigator.locks ? x=>new Promise(ok=>navigator.locks.request('mtn-dev-'+x,{ifAvailable:true},l=>{ ok(!!l); return l ? new Promise(()=>{}) : null; }).catch(()=>ok(true)))
    : x=>new Promise(ok=>{
      let c; try { c=new BroadcastChannel('mtn-dev-'+x); } catch(e){ ok(true); return; }      // blocked in the browser's settings
      const me=Math.random(); let held=false, lost=false;
      c.onmessage=e=>{ if (e.data==='no') lost=!held; else if (held || e.data<me) c.postMessage('no'); else lost=true; };
      c.postMessage(me); setTimeout(()=>{ held=!lost; if (lost) c.close(); ok(held); },150);
    });
  if (navigator.locks || window.BroadcastChannel){
    let got=await hold(id);
    for (let k=0; !got && mine && k<5; k++){ await new Promise(r=>setTimeout(r,100)); got=await hold(id); }   // after a reload the old page may take a moment to let go
    if (!got){ id=rid(); await hold(id); }
  }
  try { sessionStorage.setItem('mtn-dev',id); if (!localStorage.getItem('mtn-dev')) localStorage.setItem('mtn-dev',id); } catch(e){}
  return id;
}
const seatTag = dev => { let h=2166136261; for (const c of String(dev)) h=Math.imul(h^c.charCodeAt(0),16777619); return (h>>>0).toString(36); };   // lets a phone find its own seat without showing everyone its device id
function qrSvg(text){ if (typeof qrcode!=='function') return ''; try { const q=qrcode(0,'M'); q.addData(text); q.make(); return q.createSvgTag({cellSize:8, margin:2, scalable:true, alt:'QR code to join the game'}); } catch(e){ return ''; } }

/* ---------- small UI ---------- */
let toastT=0;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),2200); }
function modal(html){ const m=$('#modal'); m.innerHTML=`<div class="panel dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t">${html}</div>`; m.hidden=false; const f=m.querySelector('button'); if (f) f.focus(); }
function closeModal(){ const m=$('#modal'); m.hidden=true; m.innerHTML=''; }
let pending=null;
function ask(title,body,ok,fn){ pending=fn; modal(`<h2 id="dlg-t">${title}</h2><p>${body}</p><div class="ctrl">${btn('ok',ok,'red')}${btn('closem','Cancel')}</div>`); }
function confetti(){
  if (reduced()) return;
  const box=document.createElement('div'); box.className='conf'; box.setAttribute('aria-hidden','true');
  const cols=['#ff3b2f','#ffd60a','#2f8bff','#25c06a','#c45cff','#fff'];
  box.innerHTML=Array.from({length:90},(_,i)=>`<i style="left:${(Math.random()*100).toFixed(1)}%;background:${cols[i%cols.length]};animation-duration:${(2.4+Math.random()*2.4).toFixed(2)}s;animation-delay:${(Math.random()*1.2).toFixed(2)}s"></i>`).join('');
  document.body.appendChild(box); setTimeout(()=>box.remove(),6500);
}
async function fullScreen(){
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch(e){ toast('Use your browser’s own full screen (F11 or Ctrl+Cmd+F)'); }
}
let awake=null;
async function stayAwake(){       // a sleeping screen would stop the game for everyone
  if (awake || !navigator.wakeLock || document.visibilityState!=='visible') return;
  awake=true;
  try { awake=await navigator.wakeLock.request('screen'); awake.addEventListener('release',()=>{ awake=null; }); } catch(e){ awake=null; }
}

/* ---------- the start of every game ----------
   Every game opens the same way. welcome() shows it in moving pictures, next to the ways to play, and the button that is
   pressed becomes the game's S.mode:
     online  everyone on their own device, from anywhere
     wifi    the same for people in one room: the link works for everyone on the Wi-Fi
     local   everyone around one screen
   The game's own setup screen comes next, with poster() on top. Its badge says which way was picked, and Change goes back. */
const WAYS = {online:'Online game', wifi:'Local · own devices', local:'Local · one screen'};
const CONT='<path d="M36 54C50 34 84 30 96 44c8 10-4 18-10 26-6 8-16 6-20 16-4 10-12 12-18 6-8-8-18-22-12-38z"/><path d="M74 104c12-4 24 4 22 18-2 14-10 28-16 44-4 10-12 6-12-6 0-14-6-26-4-40 1-10 4-14 10-16z"/><path d="M118 70c12-8 32-6 42 4 8 8 4 18 12 26 6 8-2 18-10 24-8 8-10 24-20 32-8 6-14-4-14-16 0-12-10-18-12-30-2-12-10-20-4-30 2-4 4-8 6-10z"/><path d="M120 46c10-6 26-6 30 4-4 8-18 10-26 8-6-2-8-8-4-12z"/><path d="M70 22c10-4 22-2 22 6-2 6-12 8-18 4-6-2-8-6-4-10z"/>';
function globeSvg(id,gloss){
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="${id}o" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="${gloss?'#9be2ff':'#45a8ff'}"/><stop offset=".55" stop-color="#1e88e5"/><stop offset="1" stop-color="#0a4c9a"/></radialGradient><clipPath id="${id}c"><circle cx="100" cy="100" r="90"/></clipPath></defs>
  <circle cx="100" cy="100" r="90" fill="url(#${id}o)"/><g clip-path="url(#${id}c)"><g fill="${gloss?'#7be04f':'#5fd35a'}" stroke="#1d7a2c" stroke-width="3" stroke-linejoin="round">${CONT}</g>${gloss?'<path fill-rule="evenodd" fill="#00000038" d="M10 100a90 90 0 1 0 180 0a90 90 0 1 0-180 0zM-14 84a96 96 0 1 0 192 0a96 96 0 1 0-192 0z"/>':''}</g>
  ${gloss?'<ellipse cx="66" cy="54" rx="30" ry="15" fill="#fff" opacity=".42" transform="rotate(-32 66 54)"/>':''}<circle cx="100" cy="100" r="90" fill="none" stroke="#000" stroke-width="5"/></svg>`;
}
const arm = (d,c) => `<path d="${d}" fill="none" stroke-width="6"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"/>`;
function personF(x,y,sc,shirt,skin,hair,o={}){
  return `<g transform="translate(${x} ${y}) scale(${sc})" stroke="#000" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  ${o.chair?`<path d="M-15 -24L-16 0M15 -24L16 0" fill="none"/><rect x="-17" y="-60" width="34" height="38" rx="6" fill="${o.chair}"/>`:''}
  <rect x="-10" y="-26" width="8" height="24" rx="3" fill="#2d2f5a"/><rect x="2" y="-26" width="8" height="24" rx="3" fill="#2d2f5a"/>
  <ellipse cx="-7" cy="-1" rx="6" ry="3" fill="#222"/><ellipse cx="7" cy="-1" rx="6" ry="3" fill="#222"/>
  ${o.chair?`<rect x="-17" y="-30" width="34" height="7" rx="3" fill="${o.chair}"/>`:''}
  ${o.long?`<path d="M-13 -70Q-14 -85 0 -86Q14 -85 13 -70L14 -50L-14 -50Z" fill="${hair}"/>`:''}
  <path d="M-14 -26L-12 -52Q0 -59 12 -52L14 -26Z" fill="${shirt}"/>
  ${arm('M-12 -50Q-21 -40 -9 -31',shirt)}
  ${o.raise?`${arm('M12 -50Q23 -62 18 -76',shirt)}<rect x="12" y="-93" width="13" height="19" rx="3" fill="#111"/><rect x="14.5" y="-90" width="8" height="12" rx="1" fill="#ffd60a" stroke-width="1"/>`:arm('M12 -50Q21 -40 9 -31',shirt)}
  <rect x="-4" y="-61" width="8" height="9" fill="${skin}"/><circle cy="-69" r="11" fill="${skin}"/>
  <path d="${o.long?'M-12 -70Q-12 -84 0 -84Q12 -84 12 -70Q4 -78 -12 -70Z':'M-11 -70Q-12 -84 0 -84Q12 -84 11 -70Q6 -76 0 -75Q-6 -76 -11 -70Z'}" fill="${hair}"/>
  <circle cx="-4" cy="-68" r="1.5" fill="#000" stroke="none"/><circle cx="4" cy="-68" r="1.5" fill="#000" stroke="none"/><path d="M-4 -63Q0 -60 4 -63" fill="none" stroke-width="1.6"/></g>`;
}
function personB(x,y,sc,shirt,hair,chair,long){
  return `<g transform="translate(${x} ${y}) scale(${sc})" stroke="#000" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-15 -36Q-15 -60 0 -62Q15 -60 15 -36Z" fill="${shirt}"/><rect x="-4" y="-68" width="8" height="8" fill="#d9a47c"/><circle cy="-76" r="12" fill="${hair}"/>${long?`<path d="M-12 -76Q-13 -62 -10 -53Q0 -50 10 -53Q13 -62 12 -76" fill="${hair}"/>`:''}
  <rect x="-18" y="-44" width="36" height="32" rx="6" fill="${chair}"/><path d="M-15 -12L-17 0M15 -12L17 0" fill="none"/></g>`;
}
const circleSvg = () => `<svg viewBox="0 0 300 222" aria-hidden="true"><ellipse cx="150" cy="182" rx="140" ry="34" fill="#00000024"/>
  ${personF(70,166,.95,'#2f8bff','#c98b5f','#1b1b1f',{chair:'#fff'})}${personF(150,150,.9,'#ff4d3d','#f2c29b','#6b3b1f',{chair:'#fff',long:1,raise:1})}${personF(230,166,.95,'#25c06a','#8d5a3b','#111',{chair:'#fff'})}
  <g stroke="#000" stroke-width="2.4" stroke-linejoin="round"><circle cx="139" cy="172" r="7" fill="#fff6d6"/><circle cx="150" cy="168" r="8" fill="#fff6d6"/><circle cx="161" cy="172" r="7" fill="#fff6d6"/><path d="M128 174L134 196H166L172 174Z" fill="#ff4d3d"/><path d="M142 175L144 195M150 175V195M158 175L156 195" stroke="#fff" stroke-width="3"/><path d="M128 174L134 196H166L172 174Z" fill="none"/></g>
  ${personB(104,222,1,'#c45cff','#3a2414','#fff')}${personB(198,222,1,'#13c2cf','#e0b048','#fff')}</svg>`;
const groupSvg = () => `<svg viewBox="0 0 160 100" aria-hidden="true">${personF(36,97,.84,'#c45cff','#f5d0b5','#e0b048',{long:1})}${personF(80,93,.84,'#13c2cf','#a86b45','#111')}${personF(124,97,.84,'#ff4d3d','#c98b5f','#3a2414',{long:1})}</svg>`;
// The two ways to play in one room: around one screen, or on everyone's own device with the Wi-Fi between them.
const INK='stroke="#000" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', KID1=['#2f8bff','#c98b5f','#1b1b1f'], KID2=['#ff4d3d','#f2c29b','#6b3b1f'], KID3=['#25c06a','#8d5a3b','#111'];
function markSvg(x,y,r){ const p=[]; for (let i=0;i<24;i++){ const q=i%2?r*.68:r, a=Math.PI*i/12-Math.PI/2; p.push((x+q*Math.cos(a)).toFixed(1)+','+(y+q*Math.sin(a)).toFixed(1)); }
  return `<polygon points="${p.join(' ')}" fill="#ffd60a" stroke="#000" stroke-width="${(r*.09).toFixed(1)}" stroke-linejoin="round"/><text x="${x}" y="${(y+r*.36).toFixed(1)}" text-anchor="middle" font-family="Bangers,Impact,sans-serif" font-size="${(r*1.04).toFixed(1)}" fill="#ff3b2f" stroke="#000" stroke-width="${(r*.05).toFixed(1)}">?!</text>`; }
const oneSvg = () => `<svg viewBox="0 0 180 120" aria-hidden="true"><g ${INK}><rect x="28" y="4" width="124" height="78" rx="7" fill="#111"/><rect x="35" y="11" width="110" height="64" rx="3" fill="#fff"/></g>${markSvg(90,38,25)}
  ${personB(36,126,.8,KID1[0],KID1[2],'#fff')}${personB(90,128,.8,KID2[0],KID2[2],'#fff',1)}${personB(144,126,.8,KID3[0],KID3[2],'#fff')}</svg>`;
function ownSvg(){
  const waves='<path d="M-30 -26A42 42 0 0 1 30 -26M-18 -13A25 25 0 0 1 18 -13"/>', phone=(x,tilt)=>`<g transform="translate(${x} 92) rotate(${tilt})"><rect x="-13" y="-22" width="26" height="44" rx="5" fill="#111" ${INK}/><rect x="-9" y="-17" width="18" height="33" rx="2" fill="#fff"/>${markSvg(0,-1,9)}</g>`;
  return `<svg viewBox="0 0 180 120" aria-hidden="true"><g transform="translate(90 27) scale(.64)" fill="none" stroke-linecap="round"><g stroke="#000" stroke-width="12">${waves}<path d="M0 0v.1" stroke-width="16"/></g><g stroke="#fff" stroke-width="6.5">${waves}<path d="M0 0v.1" stroke-width="10"/></g></g>
  ${personF(32,130,1.12,...KID1)}${personF(148,130,1.12,...KID3)}${personF(90,128,1.08,...KID2,{long:1})}${phone(32,-5)}${phone(148,5)}
  <g transform="translate(90 107) scale(.8)"><g ${INK}><rect x="-31" y="-42" width="62" height="40" rx="5" fill="#111"/><rect x="-26" y="-37" width="52" height="30" rx="2" fill="#fff" stroke="none"/><path d="M-33 -2H33L40 7Q40 10 36 10H-36Q-40 10 -40 7Z" fill="#cfd3de"/></g>${markSvg(0,-22,14)}</g></svg>`;
}
// slides: [title, text, picture] for the demo reel. online: what that tile says. resume: the S.mode of a game to go back to, if there is one. over: that game has ended.
function welcome({slides, online, resume, over}){
  const tile=(id,art,title,text,ways)=>`<section class="mode ${id}" aria-labelledby="mt-${id}">${art}<div class="mt"><h2 class="h" id="mt-${id}">${title}</h2>${text?`<p class="d">${text}</p>`:''}
    <div class="mbtns">${ways}<button class="btn big mj" data-a="joinin" data-m="${id}" aria-label="Join ${id==='on'?'an online':'a local'} game">Join</button></div>
    <form class="mjoin" hidden><label class="lab" for="jr-${id}">Room code</label><input id="jr-${id}" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn big mh" type="submit">Join</button><button class="btn big mj" type="button" data-a="joinx" data-m="${id}">Cancel</button></form></div></section>`;
  const way=(m,color,art,title,text)=>`<button class="way" data-a="mode" data-m="${m}"><span class="pic" style="--c:${color}">${art}</span><b>${title}</b><span class="wd">${text}</span></button>`;
  return `<div class="home">
  ${resume ? `<div class="hjoin">${btn('resume',over?'See the final scores':`Continue your ${resume==='online'?'online':'local'} game`,'yel big')}</div>` : ''}
  ${tile('on',`<span class="ill g1">${globeSvg('ga',0)}</span><span class="ill g2">${globeSvg('gb',1)}</span>`,'Online',online,'<button class="btn big mh" data-a="mode" data-m="online" aria-label="Start an online game">Start</button>')}
  ${tile('lo',`<span class="ill p1">${groupSvg()}</span><span class="ill p2">${circleSvg()}</span>`,'Local','',way('local','#8a3fd1',oneSvg(),'One screen','Everyone looks at this one')+way('wifi','#0fa3b1',ownSvg(),'Own devices','Everyone on the same <span class="nw">Wi-Fi</span>'))}
  <section class="demo" aria-label="Gameplay demos"><div class="dh"><h2>See how it plays</h2><div class="dnav"><button data-a="reel" data-d="-1" aria-label="Previous demo">‹</button><button data-a="reel" data-d="1" aria-label="Next demo">›</button></div></div>
    <div class="reel" id="reel" tabindex="0" aria-label="Gameplay demos. Use the arrow keys to move between them.">${slides.map(([t,d,h],i)=>`<div class="slide" role="group" aria-label="Demo ${i+1} of ${slides.length}">${h}<h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
    <div class="dots">${slides.map((x,i)=>`<button data-a="reelto" data-i="${i}" aria-label="Show demo ${i+1}"></button>`).join('')}</div></section>
  </div>`;
}
// picked: what else was chosen before this screen, each with a way back: [what it says, the action of its button, the button's data, what the button changes]
const poster = (mode,title,text,art,picked=[]) => `<section class="poster">${art}<div class="pt"><span class="modeb">${WAYS[mode]}<button data-a="home">Change</button></span>${picked.map(([t,a,d,what])=>`<span class="modeb">${t}<button data-a="${a}"${attrs(d)} aria-label="Change ${what}">Change</button></span>`).join('')}<h1>${title}</h1><p>${text}</p></div></section>`;

// Own devices: the person at the game screen can join in. inner is meForm() where everyone plays for themselves.
const meForm = (name,joined) => `<form class="you" id="mename"><label class="f">Your name<input id="myname" maxlength="18" autocomplete="off" spellcheck="false" value="${esc(name)}"></label><button class="btn yel" type="submit">${joined?'Change name':'Join the game'}</button></form>`;
const mePanel = inner => `<section class="panel"><h2>Are you playing too?</h2>${inner}<p class="note">The app runs the game, so you can play from this screen like everyone else. Keep this tab open and in front until the end: the game runs in it.</p></section>`;

// The Start button, always in sight at the bottom of the setup screen, however long that gets. who: the names of the players who are in, or null
// when that doesn't matter because nobody has to join. A game that is already under way offers to go on instead. left: there were players before.
function goBar(who,noun,going,left){
  const off=who && !who.length, say = !who ? '' : off ? (going || left?'Nobody is connected right now':'Waiting for the first player to join') : `${plural(who.length,noun)}: ${who.map(esc).join(', ')}`;
  return `<div class="gobar">${going ? btn('resume','Continue the game','red big')+btn('end','End game') : off ? '<button class="btn red big" disabled>Start the game</button>' : btn('start','Start the game','red big')}${say?`<span>${say}</span>`:''}</div>`;
}
function freshBar(html){ const b=$('.gobar'), t=document.createElement('template'); t.innerHTML=html; if (b && !b.isEqualNode(t.content.firstElementChild)) b.replaceWith(t.content); }      // somebody came or went. Only when it says something else, so Start isn't replaced under someone's finger
const askNew = fn => ask('Start a new game?','The game in progress will be cleared. The settings stay. To go back to it instead, choose Continue.','Start a new game',fn);

/* ---------- the rest of every game ----------
   After the start every game goes the same way too. Pause is in the top bar, next to the room code for anyone who comes late. Pausing,
   leaving and reloading never end a game: the welcome screen offers Continue, and players read that it's paused. End game is next to
   Resume. The last screen says who won and has the same two buttons. Players' pages say the same things at the same moments. */
const LOST='Connection lost. Reconnecting…', AWAY='Can’t reach the game. It carries on when the screen that started it is back.', NEXTGAME='Stay on this page for the next game.';
const HELD=['The game is paused','It carries on when someone presses Continue on the game screen.'], WAITING=['Waiting for the game to start','The game appears here as soon as it starts.'];
// The top bar. on: a game is being played. invite: what the button for joining says, or '' when nobody can.
function topBar(on,paused,invite){
  if (!paused) offline=false;
  const h=$('#b-hold'), i=$('#b-ph'); h.hidden=!on; h.textContent=paused?'Resume':'Pause'; i.hidden=!invite; i.textContent=invite;
  $('#b-snd').textContent=muted?'Sound off':'Sound on';
}
/* While the game screen has no connection, players can't answer. So the game waits: it pauses after 3 seconds, and goes on by itself 3 seconds
   after the connection is back, when the players are back too. It's the same when someone continues a game before there is any connection.
   playing, paused: say whether it is. flip: pause it or go on. The function that comes back has to be told about every change of the connection. */
let offline=false;       // the game is paused because of that, and not by someone
function waitOut(playing,paused,flip){
  if (PHONE || !HOSTED) return ()=>{};
  let up=false, at=Date.now(), done=false;      // done: nothing more to do until the connection changes or the game is left. So someone who presses Resume after that has the last word
  setInterval(()=>{
    if (!playing()){ done=false; return; } if (done || Date.now()-at<3000) return;
    if (up ? offline && paused() : !paused()){ offline=!up; flip(); done=true; } else done=up;
  },250);
  return n=>{ if (!!n!==up){ up=!!n; at=Date.now(); done=false; } };
}
const pausedBar = () => `<div class="held" role="status">${PHONE ? HELD[0] : `<span>${offline?LOST:'Paused'}</span>${btn('hold','Resume','red')}${btn('end','End game')}`}</div>`;
const askEnd = fn => ask('End this game?','The scores so far become the final scores.','End game',fn);
// Why nobody can join from another device, when the page isn't on a web server at all
const ALONE = `<p class="note">${location.protocol==='file:' ? 'This page was opened as a file, so no other device can reach it. Type <b>npm run lan</b> in a terminal in the project folder, then open the address it prints.' : 'Playing on your own devices works once this page is on its own website.'} Here you can still play on one screen.</p>`;
const inviteLab = mode => mode==='wifi' ? 'Scan this, or open the address and enter the code' : 'Players open this link, or go to the site and enter the code';
const openInvite = o => modal(`<h2 id="dlg-t">Invite players</h2>${joinBox({...o, copy:1})}<div class="ctrl">${btn('closem','Done','red')}</div>`);
// Who won. L: [{n: name, c: color, s: points, me: this is the person looking}]. alone: what to say when only one person played.
function winPanel(L,alone){
  const most=Math.max(...L.map(p=>p.s)), top=most>0 ? L.filter(p=>p.s===most) : [], names=top.map(p=>esc(p.n));
  const title = !top.length ? 'No points this time' : alone || (top.length===1 ? (top[0].me?'You win!':`${names[0]} wins!`) : top.length>3 ? `It’s ${/^(8|11)$/.test(top.length)?'an':'a'} ${top.length}-way tie!` : `It’s a tie: ${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`);
  return `<section class="panel win">${top.length?burst(plural(most,'point'),top[0].c):''}<div><span class="rn">Final scores</span><h1>${title}</h1></div></section>`;
}
const againBar = () => PHONE ? '' : `<div class="gobar">${btn('again','Play again','red big')}${btn('change','Change players or settings')}</div>`;
// A player's page: its title, and the form that asks for a room code. none: no game answers to this code, which is most likely a typing mistake.
const playerTitle = name => { const r=cleanCode(QS.get('room')); document.title=name+(r?' · Room '+r:' · Join'); };
const roomForm = none => `<h2>${none?'No game is using the code '+esc(none):'Join the game'}</h2><div class="pcard"><p>${none?'Check the code on the game screen. If it’s right, keep this page open: it joins as soon as the game is back.':'Type the 4-letter room code from the game screen.'}</p>${none && !NEAR?'<p class="note">A game on someone’s own Wi-Fi can only be joined at the address shown next to its code.</p>':''}</div>
  <div class="pjoin"><input id="proom" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"><button class="btn red big" type="submit">Join</button><a class="btn" href="../index.html${brokerQ().replace('&','?')}">All games</a></div>`;
const NOROOM_MS=6000;      // connected for this long and still no sign of a game

/* ---------- leaving by accident ----------
   While people play, or wait for the game to start, leaving asks first. A game calls exitGuard once with a function that says who would leave:
   'runs' (the game runs on this screen, for people on other devices), 'one' (everyone is around this screen), 'waits' (players have joined, but
   the game hasn't started), 'player' (a player's own page), or '' when nothing would be interrupted.
   The link to all games and the browser's Back button get the dialog below. So does the game's name in the top bar, for which a game calls askExit.
   Closing and reloading get the browser's own question, which is the only one it allows there. Safari on phones doesn't ask even that. */
const EXIT={
  runs:['Leave the game?','It runs on this screen, so it stops for everyone until you come back and press Continue.'],
  one:['Leave the game?','It waits for you. Open it again on this device and press Continue.'],
  waits:['Leave the room?','Players have joined, and the game can’t go on without this screen.'],
  player:['Leave the room?','The game goes on without you. Your place is kept, so you can come back on this device with the same link or code.']
};
let exitKind=()=>'', exitFn=null, exiting=false;      // exitFn: what Leave does. exiting: someone has said yes
function askExit(fn){
  const x=EXIT[exitKind()]; if (!x){ fn(); return; }
  pending=null; exitFn=fn; modal(`<h2 id="dlg-t">${x[0]}</h2><p>${x[1]}</p><div class="ctrl">${btn('stay','Stay','red')}${btn('leave','Leave')}</div>`);      // Stay comes first, so that is where the keyboard is
}
function exitGuard(kind){
  exitKind=kind;
  document.addEventListener('click', e=>{
    const a=e.target.closest('a.plat'), b=e.target.closest('#modal [data-a=stay],#modal [data-a=leave]');
    if (a && EXIT[kind()] && !e.ctrlKey && !e.metaKey && !e.shiftKey){ e.preventDefault(); askExit(()=>{ exiting=true; location.href=a.href; }); }      // with one of those keys it opens somewhere else, and this page stays
    if (b){ const f=exitFn; exitFn=null; closeModal(); if (b.dataset.a==='leave' && f) f(); }
  });
  addEventListener('beforeunload', e=>{ if (!exiting && EXIT[kind()]){ e.preventDefault(); e.returnValue=''; } });
  /* A page can't stop the Back button. So during a game there is a second entry for this page in the browser's history, and Back only goes from that
     one to the first. Then the page can ask. Leave goes on to where they came from, or to all games when this page was the first in its tab. */
  let extra=!!(history.state && history.state.stay), first=extra ? !!history.state.first : history.length<2, t=0;
  setInterval(()=>{
    if (extra || exiting || !$('#modal').hidden || !EXIT[kind()] || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;      // browsers skip an entry from a page that nobody has touched yet
    try { history.pushState({stay:1,first},''); extra=true; } catch(e){}
  },300);
  const back=()=>{ exiting=true; if (first){ location.href='../index.html'+brokerQ().replace('&','?'); return; } history.back(); t=setTimeout(()=>{ location.href='../index.html'+brokerQ().replace('&','?'); },1500); };
  addEventListener('popstate', e=>{
    extra=!!(e.state && e.state.stay); if (extra || exiting) return;
    if (!EXIT[kind()]) back(); else if (!$('#modal').hidden){ pending=exitFn=null; closeModal(); } else askExit(back);      // with a dialog open, Back closes that, as people expect on a phone
  });
  addEventListener('pagehide', ()=>clearTimeout(t)); addEventListener('pageshow', ()=>{ exiting=false; });
}

/* Two tabs with the same game would both run it, and players would get two versions of it. So the tabs of one browser ask each other, and a
   second one stays out of the way, unless nothing is going on in the first. It can also be asked to take over. Resolves to true in a tab that
   has to stay out. moved: another tab took over from this one. idle: tells whether there is nothing going on here. */
function oneTab(game,moved,idle){
  let c=null; try { c=oneTab.take ? null : new BroadcastChannel('who-what-'+game); } catch(e){} if (!c) return Promise.resolve(false);
  const me=Math.random(), leave=()=>{ state='out'; moved(); }; let state='asking', heard=()=>{};
  c.onmessage=e=>{ const m=e.data;
    if (typeof m==='number'){ if (state==='runs'){ if (idle()) leave(); else c.postMessage('mine'); } else if (state==='asking'){ if (me<m) c.postMessage(me); else heard(); } }      // of tabs that ask at the same moment, the lowest number gets it. It answers with its number, because whoever asked last may not have heard that
    else if (m==='mine'){ if (state==='runs') c.postMessage('take'); else heard(); }      // a tab that was asleep woke up, and somebody is using this one
    else if (m==='there?'){ if (state==='runs') c.postMessage('mine'); }
    else if (m==='take' && state==='runs') leave(); };
  oneTab.take=()=>{ c.postMessage('take'); setTimeout(()=>location.reload(),100); };
  document.addEventListener('visibilitychange',()=>{ if (state!=='out' || document.hidden) return; let any=false; heard=()=>{ any=true; }; c.postMessage('there?'); setTimeout(()=>{ if (!any) location.reload(); },400); });      // back in this tab: is the other one still there?
  return new Promise(ok=>{ heard=()=>{ if (state==='asking'){ state='out'; ok(true); } }; c.postMessage(me); setTimeout(()=>{ if (state==='asking'){ state='runs'; ok(false); } },250); });
}
/* How the page that runs a game starts: it finds out how to reach players, and makes sure that no other tab is running the game already.
   Until then CF stays null, so nothing is sent. Resolves to true when the game can go on. Otherwise, or when another tab takes over later,
   it calls letGo, which has to stop everything the game does. */
async function takeCharge(game,letGo,idle){
  // Browsers can keep a page that someone leaves, and bring it back with the Back button, clocks and all. So it lets go of the game, and opens afresh.
  addEventListener('pagehide', e=>{ if (e.persisted) letGo(); }); addEventListener('pageshow', e=>{ if (e.persisted) location.reload(); });
  const cf=detectCF(), out=moved=>{
    letGo(); pending=null; closeModal(); topBar(false,false,''); document.body.classList.add('at-home');
    $('#stage').innerHTML=`<div class="wrap"><section class="panel"><h2>${moved?'This game moved to another tab':'This game is open in another tab'}</h2><p>${moved?'It carries on there.':'It runs there, and players see that one.'} Only one tab at a time can run it.</p><div class="ctrl" style="justify-content:flex-start;margin-top:14px">${btn('taketab','Use this tab','red big')}</div></section></div>`;
  };
  if (await oneTab(game,()=>out(true),idle)){ out(false); return false; }
  CF=await cf; joinBoxes(true); return true;
}
document.addEventListener('click', e=>{ if (e.target.closest('[data-a=taketab]')) oneTab.take(); });
// Buttons where speed counts work on the way down, so the click that follows is no second press, however long they were held.
// The keyboard, some aids for people who can't tap, and phone simulators send nothing but the click.
let touched=0; const downOn=new Set(), buttonOf = el => { const b=el.closest && el.closest('button,a,summary,[data-a],[data-b],[data-d]'); return b ? b.tagName+b.id+JSON.stringify(b.dataset) : ''; };
// Quick presses at one spot are a row, such as a double click. All of them were meant for what was there when the first one came. Whoever goes on for more than
// half a second, and not as fast, means what they see by then.
let row={}, inRow=false;             // row: where its first press was, if that was in a dialog, when it ended, and when the latest one came. inRow: this press is not the first
document.addEventListener('pointerdown', e=>{
  const t=Date.now(), x=e.clientX, y=e.clientY, dlg=!!e.target.closest('#modal');
  inRow=Math.hypot(x-row.x,y-row.y)<30 && (t-row.t<500 || t-row.last<350); if (!inRow) row={x,y,t,dlg}; row.last=t;
  if (t-touched>800) downOn.clear(); touched=t;
  // The second half of a double tap can't answer a question that the first half brought up, and can't press what was under a dialog that the first half closed.
  if (!inRow || !dlg && !row.dlg) downOn.add(buttonOf(e.target)); else if (!dlg) e.stopImmediatePropagation();
}, true);
document.addEventListener('pointerup', ()=>{ touched=Date.now(); if (!inRow) row.t=touched; }, true);
const onlyClick = e => e.detail===0 || Date.now()-touched>800;
// Such a button can be gone when the finger lifts, and then the click lands on the one that has taken its place. Nobody meant that one, so a press that began
// on a button only counts there. One that began next to a button does count: phones move the click onto a button that a finger has just missed.
addEventListener('click', e=>{ if (!onlyClick(e) && !downOn.has('') && !downOn.has(buttonOf(e.target))){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
// A button that was clicked doesn't keep the keyboard. Otherwise Enter and Space would press it again, instead of sending an answer or pausing.
// It lets go when the mouse button comes up: stopping the click itself from taking the keyboard would also take away the pressed look in Firefox.
document.addEventListener('mouseup', ()=>{ const b=document.activeElement; if (b && b.tagName==='BUTTON') b.blur(); });

let reelHold=0;      // when someone last touched the reel: it moves on by itself, but not from under their finger
const reelIdx = r => Math.round(r.scrollLeft/Math.max(1,r.clientWidth));
function reelDots(i){ const r=$('#reel'); if (!r) return; if (i==null) i=reelIdx(r); document.querySelectorAll('.dots button').forEach((b,k)=>{ if (k===i) b.setAttribute('aria-current','true'); else b.removeAttribute('aria-current'); }); }
function reelTo(i){ const r=$('#reel'); if (!r) return; const n=r.children.length; i=((i%n)+n)%n; r.scrollTo({left:i*r.clientWidth, behavior:reduced()?'auto':'smooth'}); reelDots(i); }
function reelGo(d){ const r=$('#reel'); if (r) reelTo(reelIdx(r)+d); }
document.addEventListener('scroll', e=>{ if (e.target && e.target.id==='reel') reelDots(); }, true);
['pointerdown','pointermove','wheel','touchstart','focusin'].forEach(ev=>document.addEventListener(ev, e=>{ if (e.target && e.target.closest && e.target.closest('.demo')) reelHold=Date.now(); }, {passive:true, capture:true}));
document.addEventListener('keydown', e=>{
  if (!$('#reel') || !$('#modal').hidden || !/^Arrow(Left|Right)$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest('input')) return;
  e.preventDefault(); reelHold=Date.now(); reelGo(e.key==='ArrowLeft'?-1:1);
});
setInterval(()=>{ if ($('#reel') && !document.hidden && !reduced() && Date.now()-reelHold>=9000) reelGo(1); }, 5500);
// In Firefox ' and / start a search in the page, and if someone has switched that on, every letter does. It would swallow the next buzz.
document.addEventListener('keydown', e=>{ if (e.key.length===1 && e.key!==' ' && $('#stage') && !$('#reel') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,select')) e.preventDefault(); });

/* ---------- inviting players ----------
   joinBox() shows the QR code, the room code and the link. On the computer that serves the page its address is localhost, which
   no phone can open, so there the link gets the computer's address on the Wi-Fi. The same-Wi-Fi server says what that is. Any other
   server, such as an editor's live preview, can't, and then the box asks for it. */
const LOOP = /^(localhost|0\.0\.0\.0|127(\.\d+){3}|\[::1\])$/.test(location.hostname);
const NEAR = LOOP || /^(10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\.|\.local$/.test(location.hostname);      // only people on this network can open the page
const WIFI = 'who-what-wifi';
// '192.168.1.20', also out of 'http://192.168.1.20:5500/site/', or 'my-laptop.local'. Empty when it is neither, or an address that only means this computer.
function cleanHost(v){
  const h=String(v||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/[:/].*$/,'');
  if (/^[a-z0-9-]{1,63}\.local$/.test(h)) return h;
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(h) && h.split('.').every(n=>+n<256) && !/^(0|127)\./.test(h) ? h : '';
}
// An address that someone typed goes before the server's guess, as soon as it's known to answer (typedOk).
let typedHost='', typedOk=false; try { typedHost = LOOP ? cleanHost(localStorage.getItem(WIFI)) : ''; } catch(e){}
const wifiHost = () => typedHost && (typedOk || !LAN || !LAN.length) ? typedHost : LAN && LAN[0] || '';
const atHost = h => { const p=ROOMS?LAN_PORT:location.port; return location.protocol+'//'+h+(p?':'+p:''); };
const joinOrigin = () => LOOP ? (wifiHost() ? atHost(wifiHost()) : '') : ROOMS ? atHost(location.hostname) : location.origin;
function joinLink(room){       // empty while the computer's address isn't known
  const o=joinOrigin(); if (!o) return '';
  return o+(ROOMS ? `/${gameOf(room)}/` : location.pathname)+'?room='+room+(LOOP ? brokerQ().replace(/localhost|127\.0\.0\.1/g,wifiHost()) : brokerQ());
}
const bare = u => u.replace(/^https?:\/\//,'').replace(/\/(index\.html)?$/,'');
// Does anything answer there? If this computer can't open the page at that address, a phone can't either.
async function answers(h){
  const c=new AbortController(), t=setTimeout(()=>c.abort(),2500);
  try { await fetch(atHost(h)+(ROOMS?'/':location.pathname),{mode:'no-cors', cache:'no-store', signal:c.signal}); return true; } catch(e){ return false; } finally { clearTimeout(t); }
}
const findHost = () => /Win/.test(navigator.userAgent) ? 'On Windows: Settings, Network &amp; internet, your Wi-Fi, then IPv4 address.' : /Mac/.test(navigator.userAgent) ? 'On a Mac: System Settings, Wi-Fi, Details, then IP address.' : 'On Linux: type <b>hostname -I</b> in a terminal and take the first number.';
let wifiDraft=null;        // what someone has typed there and not sent yet. It goes into every new box, whatever redraws the page
document.addEventListener('input', e=>{ if (e.target.id==='wifi-a') wifiDraft=e.target.value; });
const wifiForm = () => `<form class="wifif"><label class="lab" for="wifi-a">This computer’s address on the Wi-Fi</label><div><input id="wifi-a" value="${esc(wifiDraft==null?wifiHost():wifiDraft)}" placeholder="192.168.1.20" maxlength="80" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="btn yel" type="submit">${wifiHost()?'Change the link':'Make the link'}</button></div><p class="note">${findHost()}</p></form>`;
let wifiHelp=false;
// o.room: the room code. o.lab: what the label says. o.near: the players are in the room, so show the short address they can type.
// o.copy: with a button that copies the link. o.compact: a small one, for a corner of another panel, and o.more: what that says while there is no link yet.
function joinBox(o){
  const link=joinLink(o.room), code=`<p class="code">${esc(o.room)}</p>`, keep=`class="${o.compact?'joinc':'join'} jb" data-o="${esc(JSON.stringify(o))}"`;
  const url = !link ? '' : o.near ? `<p class="url">${esc(bare(new URL('..',link).href))}</p>` : `<p class="url">${esc(bare(link))}</p>`;
  const qr = link ? `<div class="qr">${qrSvg(link)}</div>` : o.compact ? '' : `<div class="qr none">${CF===null ? 'Connecting…' : 'The QR code shows up here once the address is in'}</div>`;      // null: the server hasn't said yet if it knows the address
  if (o.compact) return `<div ${keep}>${qr}<div class="jt"><span class="lab">${o.lab}</span>${code}${url||`<p class="url">${o.more||''}</p>`}</div></div>`;
  const notes = (NEAR && o.near ? '<p class="note">Their device has to be on the same Wi-Fi as this one.</p>' : '')
    + (NEAR && !o.near ? '<p class="note">This page runs on your own computer, so only people on the same Wi-Fi can open the link. Put the site online to invite people from anywhere.</p>' : '')
    + (NEAR && CF===false && !QS.get('broker') ? '<p class="note">The game goes through free relay servers on the internet. To play without the internet, type <b>npm run lan</b> in a terminal in the project folder, then reload this page.</p>' : '');
  return `<div ${keep}>${qr}<div class="jt">${link?`<span class="lab">${o.lab}</span>`:(CF===null?'':wifiForm())+'<span class="lab">Room code</span>'}${code}${url}${link && o.copy?btn('copylink','Copy invite link','yel','',{room:o.room}):''}<p class="note netst">${esc(o.st||'')}</p>${notes}${link && LOOP ? `<details class="wifih"${wifiHelp?' open':''}><summary>Link not opening?</summary><p class="note">Check that the phone is on the same Wi-Fi, not on mobile data or a guest network. A firewall on this computer can also block it. Or the address below is wrong:</p>${wifiForm()}</details>` : ''}</div></div>`;
}
function joinBoxes(keep){       // redraw the ones on screen, after the address changed. keep: someone who is typing in one of them goes on in the new one
  document.querySelectorAll('.jb').forEach(b=>{
    let o; try { o=JSON.parse(b.dataset.o); } catch(e){ return; } const n=b.querySelector('.netst'), f=b.querySelector('#wifi-a'), on=keep && f && f===document.activeElement, at=on && f.selectionStart; if (n) o.st=n.textContent;
    const t=document.createElement('template'); t.innerHTML=joinBox(o); const box=t.content.firstElementChild, i=box.querySelector('#wifi-a');
    if (on && !i) return;      // while the page is still connecting, a new box has no form. They keep this one until then
    b.replaceWith(box); if (on){ i.focus(); i.setSelectionRange(at,at); }
  });
}
async function setHost(v){
  const h=cleanHost(v);
  if (!h){ toast('That isn’t a Wi-Fi address. It looks like 192.168.1.20'); return; }
  if (!await answers(h)){ toast(`Nothing answers at ${h}. Check the address and try again`); return; }
  typedHost=h; typedOk=true; wifiDraft=null; wifiHelp=false; try { localStorage.setItem(WIFI,h); } catch(e){}
  joinBoxes(); toast('The link is ready');
}
// A router can give the computer another address, so one that was typed on another day is tried first.
if (typedHost) answers(typedHost).then(ok=>{ if (ok) typedOk=true; else typedHost=''; joinBoxes(true); });
document.addEventListener('toggle', e=>{ if (e.target.classList && e.target.classList.contains('wifih')) wifiHelp=e.target.open; }, true);
async function copyLink(room){
  const u=joinLink(room); if (!u){ toast('Type this computer’s Wi-Fi address first'); return; }
  let ok=false;
  try { await navigator.clipboard.writeText(u); ok=true; }
  catch(e){ const t=document.createElement('textarea'); t.value=u; t.style.cssText='position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { ok=document.execCommand('copy'); } catch(err){} t.remove(); }      // a page on a plain http address has no clipboard
  toast(ok ? 'Invite link copied' : 'Copying is blocked here. Copy the link from the screen instead.');
}
document.addEventListener('submit', e=>{
  const f=e.target; if (!f.classList) return;
  if (f.classList.contains('wifif')){ e.preventDefault(); setHost(f.querySelector('input').value); }
  if (f.classList.contains('mjoin')){ e.preventDefault(); const r=cleanCode(f.querySelector('input').value); if (r.length===4) location.href='../'+roomPath(r); else toast('Room codes have 4 letters'); }
});
document.addEventListener('keydown', e=>{ const f=e.key==='Escape' && e.target.closest('.mjoin'); if (f) FLOW.joinx(f.querySelector('[data-a=joinx]').dataset); });
// What the buttons on these screens do. A game adds them to its own actions.
const FLOW = {
  joinin:d=>{
    if (!HOSTED){ toast('Joining from another device works once this page is on its own website'); return; }
    const t=document.querySelector('.mode.'+d.m); t.querySelector('.mbtns').hidden=true; const f=t.querySelector('.mjoin'); f.hidden=false; f.querySelector('input').focus();
  },
  joinx:d=>{ const t=document.querySelector('.mode.'+d.m); t.querySelector('.mjoin').hidden=true; t.querySelector('.mbtns').hidden=false; t.querySelector('[data-a=joinin]').focus(); },
  reel:d=>{ reelHold=Date.now(); reelGo(+d.d); }, reelto:d=>{ reelHold=Date.now(); reelTo(+d.i); },
  copylink:d=>copyLink(d.room)
};
