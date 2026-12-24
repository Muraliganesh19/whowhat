// What every Who What game shares: small helpers, sound, room codes, both ways to reach other players
// (the Cloudflare room server and the public relays), QR codes, dialogs and confetti.
// A plain script with no build step: load it before the game's own <script>. Nothing here knows about any one game's rules.

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  bid:()=>tone(720,.08,'triangle',.16),
  gavel:()=>{ tone(160,.1,'square',.25); tone(120,.25,'square',.2,.13); },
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
const safeC = c => /^#[0-9a-f]{3,8}$/i.test(String(c)) ? c : '#cccccc';
function relay(room, subs, onMsg, onStatus){
  const base=`mtn-trivia/v1/${room}/`, cid='mtn'+rid(), seen=new Map();
  const got=(topic,text)=>{
    let m; try { m=JSON.parse(text); } catch(e){ return; }
    if (!m || typeof m!=='object' || !m.id || seen.has(m.id)) return;
    seen.set(m.id,Date.now());
    if (seen.size>400){ const cut=Date.now()-120000; for (const [k,v] of seen) if (v<cut) seen.delete(k); }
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

/* ---------- Cloudflare room server ----------
   When the site runs on Cloudflare (see worker/index.js), /api/health answers and the page talks to
   one Durable Object per room instead of the public MQTT relays. Same interface as relay(). */
let CF = null;   // null until detected, then true (room server) or false (public relays)
async function detectCF(){
  if (!HOSTED || QS.get('broker')) return false;
  try {
    const c=new AbortController(), t=setTimeout(()=>c.abort(),3000);
    const r=await fetch('/api/health',{cache:'no-store', signal:c.signal}); clearTimeout(t);
    if (!r.ok) return false;
    const j=await r.json(); return !!(j && j.rooms);
  } catch(e){ return false; }
}
function cfRelay(room, role, onMsg, onStatus, opts={}){
  let ws=null, closed=false, wait=1000, timer=0, ping=0, heard=0, up=false;
  const status = v => { if (up!==v){ up=v; onStatus(v?1:0); } };
  const url = () => { const q=new URLSearchParams({role}); if (opts.key) q.set('key',opts.key()); if (opts.dev) q.set('dev',opts.dev()); return `${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/room/${room}/ws?${q}`; };
  function later(){ if (closed) return; clearTimeout(timer); timer=setTimeout(open,wait); wait=Math.min(wait*2,15000); }
  function open(){
    clearTimeout(timer); if (closed) return;
    let sock; try { sock=new WebSocket(url()); } catch(e){ later(); return; }
    ws=sock;
    sock.onopen=()=>{ if (sock!==ws) return; wait=1000; heard=Date.now(); status(true);
      clearInterval(ping);
      // 'ping' is answered by Cloudflare without waking the room, so an idle room costs nothing
      ping=setInterval(()=>{ if (Date.now()-heard>75000){ try { sock.close(); } catch(e){} return; } try { sock.send('ping'); } catch(e){} },30000); };
    sock.onmessage=e=>{ if (sock!==ws) return; heard=Date.now(); if (e.data==='pong') return;
      let x; try { x=JSON.parse(e.data); } catch(err){ return; }
      if (x && typeof x.topic==='string' && x.m && typeof x.m==='object') onMsg(x.topic, x.m); };
    sock.onclose=e=>{ if (sock!==ws) return; ws=null; clearInterval(ping); status(false);
      if (e.code===4003){ closed=true; document.removeEventListener('visibilitychange',vis); if (opts.onTaken) opts.onTaken(); return; }
      later(); };
    sock.onerror=()=>{};
  }
  const vis=()=>{ if (document.visibilityState==='visible' && !ws && !closed){ wait=1000; open(); } };
  document.addEventListener('visibilitychange',vis);
  open();
  return {
    cf:true,
    pub(topic,m){ m.id=m.id||rid(); if (ws && ws.readyState===1){ try { ws.send(JSON.stringify({topic,m})); } catch(e){} } },
    close(){ closed=true; clearTimeout(timer); clearInterval(ping); document.removeEventListener('visibilitychange',vis); const o=ws; ws=null; try { o && o.close(1000); } catch(e){} }
  };
}

/* ---------- room codes ----------
   The first letter of a room code says which game it belongs to, so any join box can send a player to the
   right page. Trivia Night has every letter that isn't listed here. */
const ROOM_GAMES = {M:'math'};
const gameOf = code => ROOM_GAMES[code[0]] || 'trivia';
const cleanCode = v => String(v||'').toUpperCase().replace(/[^A-Z]/g,'');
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
  const hold=x=>new Promise(ok=>navigator.locks.request('mtn-dev-'+x,{ifAvailable:true},l=>{ ok(!!l); return l ? new Promise(()=>{}) : null; }).catch(()=>ok(true)));
  if (navigator.locks){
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
