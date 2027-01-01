// What the quick games share (Math Battle, Fact or Fake, Who Da Contri? and IPL HAWA). In a quick game everyone gets the same question at the same
// moment and the next question comes by itself. Players answer on their own devices, or all of them around one screen. This file
// has the setup screen, the players, the clock, the messages between screens and everything drawn around a question. What every game
// has is in shared.js: the welcome screen, inviting, pausing and the final scores. A plain script: load it after shared.js.
// The game's own page then calls quickGame({...}) with what is different about it. Its script starts with 'use strict' and keeps
// its own names inside a { block }, so that they can't replace the ones here. What quickGame takes:
//
//   id, name, save       its folder (also in ROOM_GAMES, see shared.js), its title, and its localStorage key
//   one, many            what a question is called: 'sum' and 'Sums'
//   counts, clocks, levels, set    what can be picked on the setup screen, and what a new game starts with. set: {n, level, secs}, with at
//                        most 50 questions of 5 to 120 seconds
//   kinds                one more thing to pick there, for a game that has it: {label:'Guess from', vals:{clues:'Clues', …}}. It's set.kind
//   slides, art          the pictures: the reel on the welcome screen, [[title, sentence, html], …], and the one on the setup poster
//   about, rules         the poster's sentence, and the points of How it plays. Both are {own, one}: own devices, and one screen
//   tip                  a line for players who are about to type their name
//   note(set)            the line under the settings
//   race                 true: the first right answer ends the question, and only the fastest player scores. On one screen players
//                        buzz with their own key, and the one who buzzed first types the answer
//                        false: everyone who is right scores, and nobody sees who is right until the question is over
//   clues                how many clues a question has, if they come one by one: the first when it opens, and the next each time set.secs is over.
//                        Everyone who is right scores, and more the earlier: with 3 clues it's 3, 2 or 1 points. A wrong answer costs a point.
//                        Goes with race:false. On one screen players buzz, as in a race, and then answer while the clues stay in sight
//   answerMs, ask        on one screen: how long the one who buzzed has to answer, and what they do then: 'type the answer'
//   word(st, a)          clues only: an answer in words, for the line that says it was wrong
//   picks                race:false only. The answers to choose from, [[a, 'Fact'], …], two of them. On one screen every player has their own
//   showMs               how long an answer stays up
//   make(set, seen)      the questions for a game: [{a, pts}, …] plus anything the game needs. a is the right answer, a whole number up to 9999
//   swap(q, qs, set, seen)     another question to use instead of q, which has already been seen
//   mark(q, whole)       what to remember a question by, for a game with a list of them, so that new ones come first: a text, or nothing if this isn't
//                        one of the list. It's asked when a question comes up on a screen, and again with its answer. q is what that screen knows, and
//                        whole the question as make() gave it, but only on the page that runs the game. seen: the texts this device has had, oldest first
//   show(q, clue), reveal(q)   what players may know about a question: while it is open (clue: the latest one that is out, from 0), and only once it is over
//   read(q, N, T)        the same fields on a player's page, checked: N(x, low, high) for numbers and T(x, length) for text
//   tag(st), open(st), done(st)    HTML: the label beside the question number, the question, and the answer
//   verdict(st, me, a)   HTML: what a player is told, as [class, html]. a is their answer {ok, ms}, if they gave one, and with clues also w,
//                        the points it was worth. Without a race, these are only known once the question is over
//   pad(a), key(key), press(d)     the answer buttons (data-d), which key stands for which button, and what pressing one does
//   stat(p)              the small print beside each player in the final scores
//   under                true: the answer buttons go under the question, not beside it
//   aloud(st, me)        what a screen reader says when a question opens, a clue comes or a question ends. Goes with an empty <p id="aloud" class="hush" role="status"> on the page

/* ---------- the rules in numbers ---------- */
const MAXP=12, ONEP=6, READY_MS=3000;  // the most players, the most around one screen, and the 3-2-1 before the first question
const COLORS=['#ff4d3d','#2f8bff','#25c06a','#ffb000','#c45cff','#13c2cf','#ff7ab8','#9bd13c','#ff8a3d','#8c9bff','#b98a5e','#d9d6e3'];
const GRACE_MS=700;                    // how long to wait for an answer that was given sooner but arrives later
const LAG_MS=1500;                     // the most a slow connection can take off a player's time
const BACK_MS=3000;                    // how long a question still waits for someone who has left. Whoever only reloads the page is back before that
/* One screen, in a race: whoever buzzes first gets the number pad. The question is covered meanwhile and there is little time, so
   that buzzing before you know the answer doesn't pay. A wrong answer costs a point, as in Cinephile, and the others go on. */
const TYPE_MS=3000, AGAIN_MS=5000;     // time to type after a buzz, and the least the others get after a wrong answer
const DEAF_MS=500;                     // presses right after a question, a clue or an answer appears are left over from what was there before
const KEYS={race:['Q','P','Z','M','G','J'], picks:['QW','OP','ZX','NM','TY','VB']};      // each player's own keys, spread over the keyboard
let G=null;                            // the game on this page, see above
const buzzes = () => G.race || G.clues>0;                                 // around one screen: players buzz, and then answer
const step = set => set.secs*1000, span = set => step(set)*(G.clues||1);  // the time for one clue, and for the whole question
const answerMs = () => G.answerMs||TYPE_MS;

/* ---------- state: the game, saved after every change ----------
   No person hosts. The page that started the game runs it, and in this code "host" only means that page.
   S.mode is how it's played, see WAYS in shared.js, and S.resume is what Continue on the welcome screen goes back to.
   S.g is the game in play. ph: ready → open → done → (next question) open …; at: when that phase began.
   On one screen a race goes open → buzz → open … → done. used: how much of the clock was gone at the buzz, look: how long the question
   has really been in sight, last: the wrong answer that was just given.
   With clues, clue is the latest one that is out, from 0, and up is when it came. It's kept, not worked out from the clock, because the
   clock can move back after a wrong answer and a clue that everyone has seen can't be hidden again.
   ans: who has answered this question, {pid, ms, ok}, and with clues also w, the points for it. Around one screen, paid: it's already
   in the player's score, and a: what they said, so that nobody else has to try it. The answer itself is only sent to players once the question is over. */
let S=null;
const fresh = () => ({v:1, view:'home', mode:'online', resume:null, room:newRoom(G.id), hostKey:rid()+rid(), players:[], names:[], set:{...G.set}, g:null, saved:0});
const own = () => S.mode!=='local';                                       // everyone on their own device: online, or on one Wi-Fi
const around = () => !own() && S.players.length>1;                        // several people around this one screen. One alone just types
function save(){ if (!S) return; S.saved=Date.now(); try { localStorage.setItem(G.save,JSON.stringify(S)); } catch(e){} }
function load(){
  let d=null; try { d=JSON.parse(localStorage.getItem(G.save)); } catch(e){}
  if (!d || d.v!==1 || !Array.isArray(d.players) || !d.set) return null;
  if (!WAYS[d.mode]) d.mode='online';                                                 // saved before there was a choice
  if (!Array.isArray(d.names)) d.names=[];
  if (G.kinds && !Object.hasOwn(G.kinds.vals,d.set.kind)) d.set.kind=G.set.kind;      // saved before there was that choice
  if (Date.now()-d.saved>2*3600e3){ d.view='home'; d.resume=null; d.players=[]; d.g=null; }                 // hours later it's a new game night
  if (d.view==='play' || d.view==='final') d.resume=d.view;
  if (d.resume==='play' && !d.g) d.resume=null;
  d.view='home';                                                                      // like every game, it opens on its welcome screen
  if (d.g) park(d);
  return d;
}
function park(d){                         // stop here until someone goes on. A question that was on screen has been seen, so another takes its place
  const g=d.g; g.hold=true;
  if (g.ph==='open' || g.ph==='buzz'){ g.qs[g.i]=G.swap(g.qs[g.i],g.qs,d.set,seen()); Object.assign(g,{ph:'ready', ans:[], due:0, buzz:null, last:null}); g.n++; }
}
/* Which questions this device has had. Every device notes what comes up on its screen, a player's too, because the next game may be started
   on that one, and it would otherwise bring back what everybody has just had. */
const SEEN = () => 'who-what-'+G.id+'-seen';
const seen = () => { try { const a=JSON.parse(localStorage.getItem(SEEN())); return Array.isArray(a)?a:[]; } catch(e){ return []; } };
function remember(q){ const x=G.mark && G.mark(q, PHONE ? null : S.g.qs[S.g.i]); if (x) try { localStorage.setItem(SEEN(),JSON.stringify([...seen().filter(y=>y!==x),x])); } catch(e){} }
const change = fn => { fn(); save(); render(); bcast(); };
const seatOf = pid => S.players.findIndex(p=>p.pid===pid);
const meSeat = () => own() ? S.players.findIndex(p=>p.me) : !around() ? 0 : S.g && S.g.ph==='buzz' ? seatOf(S.g.buzz) : -1;      // whose answer is typed on this screen
const online = p => !own() || p.me || (NET.dev.has(p.dev) && (NET.cf || Date.now()-NET.dev.get(p.dev)<45000));

/* ---------- players ---------- */
function freeName(name,self){
  const used=x=>S.players.some(p=>p!==self && p.name.toLowerCase()===x.toLowerCase());
  let out=name; for (let k=2; used(out); k++) out=cleanName(name.slice(0,15))+' '+k; return out;
}
function addPlayer(name,extra){
  if (S.players.length>=(own()?MAXP:ONEP)) return null;
  const color=COLORS.find(c=>!S.players.some(p=>p.color===c)), p={pid:rid(), name:freeName(name), color, pts:0, best:null, right:0, ...extra};
  S.players.push(p); return p;
}
function takeSeat(dev,raw){
  const name=cleanName(raw); if (!name || !own()) return;
  let p=S.players.find(x=>x.dev===dev); if (p && p.name===freeName(name,p)) return;      // nothing new, so nothing moves under anyone's finger
  if (!p){ p=S.players.find(x=>!x.me && !online(x) && x.name.toLowerCase()===name.toLowerCase()); if (p) p.dev=dev; }   // back on another phone
  if (p) p.name=freeName(name,p); else if (!addPlayer(name,{dev})) return;
  save(); renderKeep(); bcast();
}
// Online, Local on own devices, or Local on one screen: a button on the welcome screen.
function startMode(m){
  const go=()=>{ change(()=>{
    const was=own(); if (!was) S.names=S.players.map(p=>p.name);
    S.mode=m; S.g=null; S.resume=null; S.view='lobby';
    if (own()){ if (!was) S.players=[]; return; }                                     // names typed for one screen have no device to answer on
    const names=(S.names.length ? S.names : S.players.map(p=>p.name)).slice(0,ONEP); S.players=[];
    (names.length ? names : ['Player 1','Player 2']).forEach(n=>addPlayer(n));
  }); netStart(); $('#stage').scrollTop=0; };
  if (S.resume==='play') askNew(go); else go();
}

/* ---------- playing ---------- */
const keyNow = () => S.g.id+':'+S.g.n;
function begin(){
  if (!S.players.length) return;
  change(()=>{
    S.players.forEach(p=>{ p.pts=0; p.best=null; p.right=0; });
    S.g={id:rid().slice(0,6), n:0, qs:G.make(S.set,seen()), i:0, ph:'ready', at:Date.now(), ans:[], due:0, win:null, hold:false}; S.view='play'; S.resume=null;
  });
}
function resume(){ change(()=>{ S.view=S.resume||'lobby'; S.resume=null; if (S.view==='play') Object.assign(S.g,{hold:false, at:Date.now()}); }); netStart(); }
function openQ(){ change(()=>{ const g=S.g, t=Date.now(); Object.assign(g,{ph:'open', at:t, ans:[], due:0, win:null, hold:false, clue:0, up:t, seen:t, look:0, used:0, buzz:null, last:null}); g.n++; }); SFX.flip(); }
function answer(p,a,ms,k){
  const g=S.g; if (S.view!=='play' || !g || g.ph!=='open' || k!==keyNow() || !Number.isInteger(a) || g.ans.some(x=>x.pid===p.pid)) return;
  const el=Date.now()-g.at;
  ms=Number.isFinite(ms) ? Math.round(Math.max(0, el-LAG_MS, Math.min(ms,el))) : el;   // the player's own clock decides, within reason
  if (ms>span(S.set)) return;
  const ok=a===g.qs[g.i].a, w=G.clues ? {w:worth(ok,Math.min(g.clue,Math.floor(ms/step(S.set))))} : {};      // the clue that was out when they answered, not when it got here
  change(()=>{ g.ans.push({pid:p.pid, ms, ok, ...w}); if (G.race && ok && !g.due) g.due=Date.now()+GRACE_MS; });
  if (G.race && !ok && p.me) SFX.wrong(); else if (!g.due) SFX.tick();
  allIn();
}
const worth = (ok,clue) => ok ? G.clues-clue : -1;      // the points for an answer, when there are clues
function allIn(){                         // nobody is still thinking, so the question ends
  const g=S && S.g; if (!g || g.ph!=='open' || !g.ans.length) return;
  if (S.players.filter(p=>online(p) || NET.left.has(p.dev)).every(p=>g.ans.some(x=>x.pid===p.pid))) closeQ();
}
function clueUp(){                        // the next clue, for everyone at the same moment
  const g=S.g, t=Date.now(); change(()=>{ g.clue++; g.up=t; g.at=Math.min(g.at,t-g.clue*step(S.set)); }); SFX.flip();
}
function skip(){                          // the button under a question: the next clue if there is one, otherwise the answer
  const g=S.g; if (!g || g.ph!=='open') return;
  if (G.clues && Date.now()-g.up<DEAF_MS) return;                         // that press was meant for what was there before
  if (G.clues && g.clue<G.clues-1) clueUp(); else closeQ();
}
// One screen, when players buzz: the first one gives the answer. a is null when there was none in time.
function buzz(i){
  const g=S.g, p=S.players[i], t=Date.now(); if (S.view!=='play' || !g || g.ph!=='open' || !buzzes() || !around() || !p || t-g.seen<DEAF_MS || g.ans.some(x=>x.pid===p.pid)) return;
  change(()=>{ Object.assign(g,{ph:'buzz', buzz:p.pid, used:t-g.at, look:g.look+t-g.seen, at:t, last:null}); g.n++; }); SFX.buzz(i);
}
function judge(a){
  const g=S.g, p=S.players[seatOf(g.buzz)], ok=a===g.qs[g.i].a, t=Date.now(); if (g.ph!=='buzz') return;
  change(()=>{
    if (p){ g.ans.push({pid:p.pid, ms:g.look, ok, ...(G.clues?{w:worth(ok,g.clue), paid:!ok, a}:{})}); if (!ok) p.pts--; }
    g.last=ok||!p?null:{pid:p.pid, a};
    Object.assign(g,{ph:'open', at:t-Math.min(g.used, Math.max(0,span(S.set)-AGAIN_MS)), seen:t, buzz:null}); g.n++;
  });
  if (ok || g.ans.length>=S.players.length) closeQ(); else SFX.wrong();
}
let shut=0;                              // when the latest question ended
function closeQ(){
  const g=S.g; if (g.ph!=='open') return;
  const by=x=>S.players.find(p=>p.pid===x.pid), right=g.ans.filter(x=>x.ok && by(x)).sort((x,y)=>x.ms-y.ms);
  change(()=>{
    g.ph='done'; g.at=shut=Date.now(); g.win=right.length?right[0].pid:null;
    if (G.clues){ for (const x of g.ans) if (!x.paid && by(x)) by(x).pts+=x.w; }
    else for (const x of G.race ? right.slice(0,1) : right) by(x).pts+=g.qs[g.i].pts||1;
    for (const x of right){ const p=by(x); p.right=(p.right||0)+1; if (p.best==null || x.ms<p.best) p.best=x.ms; }
  });
  right.length ? SFX.right() : SFX.end();
}
function nextQ(){
  const g=S.g; if (S.view!=='play' || !g || g.ph!=='done' || g.hold || Date.now()-shut<DEAF_MS) return;      // that press was still meant for the question
  if (g.i+1<g.qs.length){ g.i++; openQ(); } else finish();
}
function hold(){                          // pause, for the doorbell or a drink, and go on
  const g=S.g; if (S.view==='play' && g) change(()=>{ if (g.hold) Object.assign(g,{hold:false, at:Date.now()}); else park(S); });
}
function finish(){ change(()=>{ S.view='final'; S.g=null; }); if (S.players.some(p=>p.pts>0)) confetti(); SFX.fanfare(); }
setInterval(()=>{                        // moves the game along
  if (PHONE || !S || S.view!=='play' || !S.g) return;
  const g=S.g, el=Date.now()-g.at;
  if (g.ph==='buzz'){ if (el>=answerMs()) judge(IN.v===''?null:Number(IN.v)); }          // time's up: what has been typed so far counts
  else if (g.ph==='open'){
    if (G.clues && g.clue<G.clues-1){ if (el>=(g.clue+1)*step(S.set)){ moved=Date.now(); clueUp(); } }
    else if ((g.due && Date.now()>=g.due) || el>=span(S.set)+GRACE_MS) closeQ();
  }
  else if (g.ph==='ready'){ if (!g.hold && el>=READY_MS) openQ(); }
  else if (!g.hold && el>=G.showMs){ moved=Date.now(); nextQ(); }
},50);

/* ---------- network: the side of the page that runs the game ---------- */
const NET={r:null, up:0, cf:false, dev:new Map(), left:new Map()}, netWait=waitOut(()=>S && own() && S.view==='play' && !!S.g, ()=>S.g.hold, ()=>hold());
let lastTs=0, bT=0, bAt=0;
function netStart(){                     // not for one screen, and not while someone only looks at the welcome screen, so that doesn't use up a room code
  if (!HOSTED || !S || NET.r || CF===null || !own() || (S.view==='home' && !S.resume && !S.players.some(p=>p.dev))) return;
  const up=n=>{ NET.up=n; if (n) bcast(true); netBits(); netWait(n); };
  NET.cf=CF;
  NET.r=CF ? cfRelay(S.room,'host',hostMsg,up,{key:()=>S.hostKey, onTaken:()=>{ NET.r=null; NET.up=0; S.room=newRoom(G.id); save(); render(); netStart(); toast('That room code was taken, so the game picked a new one: '+S.room); }})
           : relay(S.room,['in'],hostMsg,up);
}
function bcast(now){                      // changes in quick succession go out together. A message that is already on its way isn't put off, or a busy room would never hear anything
  const wait=now?0:20, at=performance.now()+wait; if (!NET.r || (bT && bAt<=at)) return;
  clearTimeout(bT); bAt=at; bT=setTimeout(()=>{ bT=0; if (NET.r && S) NET.r.pub('host',gameState(),true); },wait);
}
setInterval(()=>{ if (NET.r && !NET.cf && S.g && S.g.ph==='open') bcast(true); },2000);     // the public relays can lose a message, and a question is short
setInterval(()=>{ if (NET.r && !NET.cf){ bcast(true); netBits(); } },10000);
function hostMsg(topic,m){
  if (topic==='sys'){                    // room server: who's connected
    if (m.t==='roster' && Array.isArray(m.devs)){ NET.dev.clear(); m.devs.forEach(d=>{ if (d && typeof d.dev==='string') NET.dev.set(d.dev,Date.now()); }); netBits(); }
    else if (m.t==='bye' && typeof m.dev==='string'){
      const d=m.dev; NET.dev.delete(d); netBits(); clearTimeout(NET.left.get(d)); NET.left.set(d,setTimeout(()=>{ NET.left.delete(d); allIn(); },BACK_MS));
    }
    return;
  }
  if (topic!=='in' || typeof m.dev!=='string' || !m.dev) return;
  const dev=m.dev.slice(0,40), known=NET.dev.has(dev); NET.dev.set(dev,Date.now()); if (!known) netBits();
  if (m.t==='hi'){ if (m.need) bcast(true); if (typeof m.name==='string') takeSeat(dev,m.name); return; }
  const p=S.players.find(x=>x.dev===dev);          // the device decides whose answer it is
  if (m.t==='ans' && p) answer(p,m.a,m.ms,m.k);
}
/* What every screen is drawn from: the game screen sends this to players and also draws itself from it. held: someone left a game for
   the welcome screen, and can go back to it. one: it's now played on one screen, so there is nothing to do on other devices. */
function gameState(){
  const g=S.g;
  const o={t:'state', g:G.id, b:BOOT, ts:(lastTs=Math.max(Date.now(),lastTs+1)), v:S.view, held:S.resume==='play'?1:0, one:own()?0:1, full:S.players.length>=MAXP?1:0, set:S.set,
    players:S.players.map(p=>({n:p.name, c:p.color, s:p.pts, b:p.best, r:p.right||0, ...(p.dev?{d:seatTag(p.dev)}:{})}))};
  if (S.view==='play' && g){
    const q=g.qs[g.i], done=g.ph==='done';
    o.q={k:keyNow(), i:g.i, N:g.qs.length, ph:g.ph, hold:g.hold?1:0, el:Date.now()-g.at,
      ans:g.ans.map(x=>({i:seatOf(x.pid), ...(G.race||done||(G.clues&&around())?{ok:x.ok?1:0, ms:x.ms, ...(G.clues?{w:x.w}:{})}:{})})).filter(x=>x.i>=0)};   // on their own devices and without a race, who is right would give the answer away
    if (g.ph!=='ready') Object.assign(o.q, G.show(q,g.clue), G.clues?{clue:g.clue}:{});
    if (done) Object.assign(o.q, G.reveal(q), {a:q.a, win:g.win==null?-1:seatOf(g.win)});
  }
  return o;
}
const netText = () => netLine(NET.cf,NET.up);
function netBits(){ if (S && !PHONE){ if (S.view==='lobby') freshBar(startBar()); document.querySelectorAll('.netst').forEach(e=>{ e.textContent=netText(); }); document.querySelectorAll('[data-pn]').forEach(x=>{ const p=S.players[+x.dataset.pn]; if (p) x.textContent=seatText(p); }); } }
const seatText = p => p.me ? 'You' : online(p) ? 'Joined' : 'Not connected';

/* ---------- network: a player's side ---------- */
const PH={room:'', st:null, at:0, me:-1, dev:'', up:0, r:null, hostOn:null, asked:0, edit:false, t0:0};      // t0: when this page first got through
const hostQuiet = () => !PH.st || (PH.r && PH.r.cf ? PH.hostOn===false : Date.now()-PH.at>25000);
function hi(need,name){ if (PH.r) PH.r.pub('in',{t:'hi', dev:PH.dev, team:-1, need:need?1:0, ...(name?{name}:{})}); }
function phoneBoot(){
  document.body.classList.add('phone'); playerTitle(G.name);
  const r=cleanCode(QS.get('room'));
  if (r.length===4){ if (otherGame(r,G.id)) return; PH.room=r; }
  render();
  Promise.all([detectCF().then(v=>{ CF=v; }),pickDev().then(id=>{ PH.dev=id; })]).then(()=>{ if (PH.room) phoneJoin(); });
  setInterval(()=>{ if (PH.r && !PH.r.cf) hi(hostQuiet()); render(); },15000);
  document.addEventListener('visibilitychange',()=>{ if (document.visibilityState==='visible' && hostQuiet()) hi(true); });
}
function phoneJoin(){
  const got=(topic,m)=>{
    if (topic==='sys'){ if (m.t==='host'){ PH.hostOn=!!m.on; render(); } return; }
    if (topic!=='host') return;
    const st=readState(m); if (!st || (PH.st && st.ts<=PH.st.ts)) return;
    const tag=seatTag(PH.dev), k=st.players.findIndex(p=>p.d===tag);
    if (k>=0 && PH.me<0) PH.asked=0;
    PH.st=st; PH.at=Date.now(); PH.me=k; if (k<0) PH.edit=false;
    if (!PH.r.cf && m.b!==PH.b){ PH.b=m.b; hi(false); }                     // the room server knows who is there, on the public relays players say so themselves
    render();
  };
  const up=n=>{ if (n && !PH.t0){ PH.t0=Date.now(); setTimeout(render,NOROOM_MS+50); }
    PH.up=n; if (n) hi(CF || hostQuiet()); render(); };                    // the room server forgets the last state while a quiet room sleeps
  PH.r=CF ? cfRelay(PH.room,'player',got,up,{dev:()=>PH.dev}) : relay(PH.room,['host'],got,up);
}
// Anyone with the room code can publish to a public relay, so a player's page rebuilds the state field by field.
function readState(m){
  try {
    if (!m || m.t!=='state' || m.g!==G.id || !Number.isFinite(m.ts) || !Array.isArray(m.players) || !['home','lobby','play','final'].includes(m.v)) return null;
    const N=(x,lo,hi)=>Math.min(hi,Math.max(lo,Math.floor(Number(x))||0)), T=(x,len)=>String(x==null?'':x).slice(0,len), s=m.set||{};
    const st={ts:m.ts, v:m.v, held:!!m.held, one:!!m.one, full:!!m.full, set:{n:N(s.n,1,50), level:Object.hasOwn(G.levels,s.level)?s.level:G.set.level, secs:N(s.secs,5,120), ...(G.kinds?{kind:Object.hasOwn(G.kinds.vals,s.kind)?s.kind:G.set.kind}:{})},
      players:m.players.slice(0,MAXP).map(p=>({n:T(p.n,18), c:safeC(p.c), s:N(p.s,-99,999), b:p.b==null?null:N(p.b,0,120000), r:N(p.r,0,50), d:T(p.d,12)}))};
    if (st.v==='play'){
      const q=m.q||{}, np=st.players.length;
      if (!['ready','open','done'].includes(q.ph)) return null;
      st.q={...G.read(q,N,T), k:T(q.k,12), clue:N(q.clue,0,(G.clues||1)-1), i:N(q.i,0,49), N:N(q.N,1,50), ph:q.ph, hold:!!q.hold, el:N(q.el,0,600000), a:N(q.a,0,9999), win:Number.isInteger(q.win)&&q.win>=0&&q.win<np?q.win:-1,
        ans:(Array.isArray(q.ans)?q.ans:[]).slice(0,MAXP).filter(x=>x&&Number.isInteger(x.i)&&x.i>=0&&x.i<np).map(x=>({i:x.i, ...(x.ok==null?{}:{ok:x.ok?1:0}), ms:N(x.ms,0,120000), w:N(x.w,-1,9)}))};
    }
    return st;
  } catch(e){ return null; }
}

/* ---------- answering: the same on the game screen and on players' screens ---------- */
const IN={k:'', v:'', a:null, sent:0, t0:0};   // v: what's typed so far, a: what was sent
let V=null;                               // what's on screen: {st, at, me}
function newKey(st,at){                   // a question just appeared on this screen, so its clock starts now
  const q=st.q; if (!q || (q.ph!=='open' && q.ph!=='buzz')) return;
  if (IN.k===q.k){ if (at-q.el<IN.t0-1000) IN.t0=at-q.el; return; }                    // joined on an old copy of the state, and now the real one is here
  let t0=PHONE && q.el<LAG_MS ? at : at-q.el;
  try { const id=G.save+'-t0', o=JSON.parse(sessionStorage.getItem(id)||'null'); if (o && o.k===q.k) t0=Math.min(t0,o.t0); sessionStorage.setItem(id,JSON.stringify({k:q.k,t0})); } catch(e){}   // a reload doesn't restart it
  Object.assign(IN,{k:q.k, v:'', a:null, sent:0, t0});
}
const myAns = () => V && V.st.q && V.st.q.ans.find(x=>x.i===V.me);
const timeFor = st => st.q.ph==='buzz' ? answerMs() : span(st.set);
const canType = () => !!(V && V.st.q && (V.st.q.ph==='open' || V.st.q.ph==='buzz') && V.me>=0 && !IN.sent && !myAns() && Date.now()-IN.t0<timeFor(V.st));
const press = d => { if (canType() && (G.race || V.st.q.ph==='buzz' || Date.now()-IN.t0>=DEAF_MS)) G.press(d); };        // in a race, or after a buzz, everyone answers right away
function send(a){
  const k=IN.k; let ms=Date.now()-IN.t0; IN.sent=Date.now(); IN.a=a;
  if (G.clues){ const c=V.st.q.clue, t=step(V.st.set); ms=Math.max(c*t, Math.min(ms,(c+1)*t-1)); }     // what counts is the clue that was on this screen
  if (!PHONE){ if (S.g.ph==='buzz') judge(a); else answer(S.players[V.me],a,ms,k); return; }
  const go=()=>PH.r && PH.r.pub('in',{t:'ans', dev:PH.dev, k, a, ms});
  go(); try { if (navigator.vibrate) navigator.vibrate(30); } catch(e){}
  const again=setInterval(()=>{ if (IN.k===k && V.st.q && V.st.q.k===k && V.st.q.ph==='open' && !myAns() && Date.now()-IN.t0<span(V.st.set)+GRACE_MS) go(); else clearInterval(again); },1500);   // the line may have been down. The host only counts the first, and only until time is up
  render();
}

/* ---------- views ---------- */
const secs = ms => (ms/1000).toFixed(1)+' s';
const seg = (key,vals,label) => `<div><span class="lab">${label}</span><div class="seg" role="group" aria-label="${label}">${vals.map(([v,t])=>`<button class="segb" data-a="set" data-k="${key}" data-v="${v}" aria-pressed="${String(S.set[key])===String(v)}">${t}</button>`).join('')}</div></div>`;
const rules = one => `<ul class="how">${G.rules[one?'one':'own'].map(r=>`<li>${r}</li>`).join('')}</ul>`;
function placed(st){ const L=st.players.map((p,i)=>({...p,i})).sort((a,b)=>b.s-a.s || a.i-b.i); L.forEach((p,k)=>{ p.r1 = k && L[k-1].s===p.s ? L[k-1].r1 : k+1; }); return L; }
const ranking = (st,me,full) => `<ol class="rank${full?' full':''}">${placed(st).map(p=>`<li class="${p.i===me?'me':''}" style="--tc:${p.c}"><b>${p.r1}</b><i></i><span>${esc(p.n)}</span>${full?`<small>${G.stat(p)}</small>`:''}<em>${p.s}</em></li>`).join('')}</ol>`;

const homeView = () => welcome({slides:G.slides, resume:S.resume && S.mode, over:S.resume==='final', online:'Everyone plays on their own phone or laptop, from anywhere. Share a link and go.'});
const seatKeys = i => (G.picks ? KEYS.picks : KEYS.race)[i] || '';
function invitePanel(){
  return HOSTED ? joinBox({...inviteBox(), copy:1}) : ALONE;
}
const inviteBox = () => ({room:S.room, near:S.mode==='wifi'?1:0, st:netText(), lab:inviteLab(S.mode)});
function whoPanel(){                     // the setup screen's list of players: names to type for one screen, or whoever has joined
  const P=S.players, x=(p,i)=>`<button class="dropp" data-a="drop" data-i="${i}" aria-label="Remove ${esc(p.name)}" title="Remove">×</button>`;
  if (own()) return `<h2>Who’s playing?</h2>${P.length?`<ul class="plist">${P.map((p,i)=>`<li style="--tc:${p.color}"><span class="dot"></span><span class="nm">${esc(p.name)}</span><small data-pn="${i}">${seatText(p)}</small>${x(p,i)}</li>`).join('')}</ul>`:'<p class="note">Nobody yet. Players appear here as they join.</p>'}`;
  const key=i=>[...seatKeys(i)].map((k,j)=>`<kbd>${k}</kbd>${G.picks?`<small>${esc(G.picks[j][1])}</small>`:''}`).join('');
  return `<h2>Who’s playing?</h2><ul class="plist one">${P.map((p,i)=>`<li style="--tc:${p.color}"><span class="dot"></span><label class="f"><span>Player ${i+1}</span><input id="ln${i}" data-ln="${i}" value="${esc(p.name)}" maxlength="18" autocomplete="off" spellcheck="false"></label>${P.length>1?`<span class="keys2" title="${G.picks?'Your keys':'Your key'}">${key(i)}</span>${x(p,i)}`:''}</li>`).join('')}</ul>
    ${P.length<ONEP?'<button class="addp" data-a="addp">+ Add a player</button>':''}
    <p class="note">${P.length>1 ? TOUCH ? G.picks?'Everyone taps their own two buttons.':'Everyone buzzes by tapping their name.' : G.picks?'Everyone picks with their own two keys, or by tapping their own buttons.':'Everyone buzzes with their own key, or by tapping their name.' : 'Playing alone is good practice. Add players to play against each other.'}</p>`;
}
function setupView(){
  const o=own(), me=S.players.find(p=>p.me);
  return `<div class="wrap">${poster(S.mode,G.name,G.about[o?'own':'one'],G.art)}
    ${o?`<section class="panel"><h2>Invite players</h2>${invitePanel()}</section>${mePanel(meForm(me?me.name:X.name,me))}`:''}
    <div class="two"><section class="panel">${whoPanel()}</section>
    <section class="panel"><h2>Settings</h2><div class="opt">${seg('n',G.counts.map(n=>[n,n]),G.many)}${G.kinds?seg('kind',Object.entries(G.kinds.vals),G.kinds.label):''}${seg('level',Object.entries(G.levels),'Level')}${seg('secs',G.clocks.map(n=>[n,n+' s']),'Time for each '+(G.clues?'clue':G.one))}</div><p class="note">${G.note(S.set)}</p></section></div>
    <section class="panel"><h2>How it plays</h2>${rules(around())}</section>
    ${startBar()}</div>`;
}
const startBar = () => goBar(own() ? S.players.filter(online).map(p=>p.name) : null, 'player', false, S.players.length>0);
const clock = () => '<div class="clk" id="clk"><b></b></div>';
const cap = s => s[0].toUpperCase()+s.slice(1);
const head = st => `<div class="qh"><span class="rn">${cap(G.one)} ${st.q.i+1} of ${st.q.N}</span>${G.tag(st)}${st.q.ph==='open'||st.q.ph==='buzz'?clock():''}</div>`;
function said(st){                        // who has answered, and in a race also who is right
  const q=st.q;
  return `<ul class="said" aria-label="Who has answered">${st.players.map((p,i)=>{ const a=q.ans.find(x=>x.i===i), hush=a&&a.ok==null; return `<li class="${!a?'':hush?'in':a.ok?(q.ph==='done'?'ok':'in'):'no'}" style="--tc:${p.c}"><i>${!a?'':hush||a.ok?'✓':'×'}</i><span>${esc(p.n)}</span>${a&&q.ph==='done'?`<b>${secs(a.ms)}</b>`:''}</li>`; }).join('')}</ul>`;
}
function verdict(st,me){
  const v=me<0 || st.q.ph==='ready' ? null : G.verdict(st,me,st.q.ans.find(x=>x.i===me));
  return v ? `<p class="verd ${v[0]}" role="status">${v[1]}</p>` : '';
}
const pad = (st,me) => me>=0 && (st.q.ph==='open' || st.q.ph==='buzz') ? G.pad(st.q.ans.find(x=>x.i===me)) : '';
const nextLine = '<p class="nxt" id="nxt"></p>';
function question(st){
  const q=st.q;
  if (q.ph==='ready') return `<div class="sumw"><p class="sum"${q.hold?' style="--n:21"':''} role="status">${q.hold?`${cap(G.one)} ${q.i+1} is next`:'Get ready <span class="big3" id="cnt"></span>'}</p></div>`;
  if (q.ph==='buzz' && G.race){ const p=S.players[seatOf(S.g.buzz)]; return `<div class="sumw cover">${burst(p.name+'!',p.color)}<p class="big" role="status">Type the answer, quick!</p></div>`; }
  return q.ph==='done' ? G.done(st) : G.open(st);
}
// Everyone around one screen: a card each, with their score. The card is the buzzer, or it holds the answers to pick from.
function cards(st){
  const q=st.q, g=S.g, open=q.ph==='open';
  return `<div class="cards${G.picks?' pk':''}">${S.players.map((p,i)=>{
    const a=q.ans.find(x=>x.i===i), on=g.ph==='buzz' && g.buzz===p.pid, done=q.ph==='done', won=done && a && a.ok && (!G.race || q.win===i);
    const say = won ? '+'+(G.clues?a.w:g.qs[g.i].pts||1) : buzzes() ? (a && !a.ok ? '−1' : '') : done ? (a ? 'Wrong' : 'No pick') : a ? '✓' : '';
    const cls = won?' won':on?' on':a && (buzzes()?!a.ok:done && !a.ok)?' out':a?' in':'', head2=`<b>${esc(p.name)}</b><em>${p.pts}</em>`;
    if (!G.picks) return `<button class="ply${cls}" style="--tc:${p.color}" data-b="${i}"${open && !a?'':' disabled'} aria-label="${esc(p.name)}, ${plural(p.pts,'point')}. Buzz">${head2}<kbd>${seatKeys(i)}</kbd><small>${say}</small></button>`;
    return `<div class="ply${cls}" style="--tc:${p.color}" role="group" aria-label="${esc(p.name)}, ${plural(p.pts,'point')}">${head2}${open && !a ? `<span class="pks">${G.picks.map(([v,t],k)=>`<button data-b="${i}" data-v="${k}">${esc(t)}<kbd>${seatKeys(i)[k]}</kbd></button>`).join('')}</span>` : `<small>${say}</small>`}</div>`;
  }).join('')}</div>`;
}
function hint(st){                        // the line under a question on one screen
  const q=st.q, l=S.g.last, p=l && S.players[seatOf(l.pid)];
  if (p && q.ph==='open') return `<p class="verd no" role="status">${l.a==null?`Out of time: ${esc(p.name)}`:`${esc(G.word?G.word(st,l.a):l.a)} is not it. ${esc(p.name)}`} loses a point<span class="rest"> and sits this ${G.one} out</span>.</p>`;
  if (q.ph==='buzz' && !G.race) return `<p class="verd" role="status">${esc(S.players[seatOf(S.g.buzz)].name)}, ${G.ask}!</p>`;
  return q.ph==='open' ? `<p class="nxt">${G.picks?`${TOUCH?'Tap your own answer':'Pick with your own keys, or tap'}. Nobody sees what you picked.`:`Know it? ${TOUCH?'Tap your name':'Press your key, or tap your name'}. Then ${G.ask||'type the answer'}.`}</p>` : '';
}
function playView(st,me){                 // the game screen
  const q=st.q, many=around(), side=many && !G.picks, ctl = q.ph==='open' ? btn('skip',G.clues && q.clue<G.clues-1 ? 'Next clue' : G.race ? 'Skip this '+G.one : 'Show the answer') : q.ph==='done' && !q.hold ? btn('next','Skip the wait','','→') : '';
  if (many) return `<div class="wrap"><div class="game one${side?'':' wide'}${q.ph==='buzz'?' bz':''}"><div class="wrap" style="width:100%"><section class="panel">${head(st)}<div class="mid">${question(st)}</div><div class="low">${hint(st)}${q.ph==='done'?nextLine:''}</div></section>
    ${cards(st)}<div class="ctrl">${ctl}</div></div>${side?`<div class="side">${G.pad()}</div>`:''}</div></div>`;
  const names = G.race || q.ph!=='done' ? said(st) : '', next = q.ph==='done' ? nextLine : '', ctrl = `<div class="ctrl">${ctl}</div>`;
  if (G.under) return `<div class="wrap"><div class="game"><div class="wrap" style="width:100%"><section class="panel">${head(st)}${next}${question(st)}</section>${pad(st,me)}${verdict(st,me)}${names}</div>
    <div class="wrap" style="width:100%"><section class="panel"><h3>Scores</h3>${ranking(st,me)}</section>${ctrl}</div></div></div>`;      // the names come last, so that however many there are, they push nothing off the screen
  return `<div class="wrap"><div class="game"><div class="wrap" style="width:100%"><section class="panel">${head(st)}${question(st)}${names}${next}</section>
    ${verdict(st,me)}${ctrl}</div>
    <div class="wrap" style="width:100%">${pad(st,me)}<section class="panel"><h3>Scores</h3>${ranking(st,me)}</section></div></div></div>`;
}
function finalBits(st,me){
  const P=st.players; return winPanel(P.map((p,i)=>({...p, me:i===me})), P.length===1 ? `${P[0].r} of ${st.set.n} right` : '')+`<section class="panel">${ranking(st,me,true)}</section>`;
}
function phoneView(){
  const st=PH.st, me=PH.me, net=!PH.up?'Connecting…':hostQuiet()?'Waiting for the game screen…':'Connected', p=st&&me>=0?st.players[me]:null;
  const top=`<div class="phd" style="--tc:${p?p.c:'#ffd60a'}"><b>${p?esc(p.n):G.name}</b>${p?`<span class="ps">${p.s}<small>${p.s===1?'point':'points'}</small></span><button data-p="edit">Name</button>`:PH.room?`<span>Room ${esc(PH.room)}</span>`:''}</div>`;
  const wrap=b=>`<div class="pw">${top}${b}</div>`, lost='<p class="plost" id="plost" role="status" hidden></p>', none=!st && PH.t0 && Date.now()-PH.t0>NOROOM_MS && !(PH.r.cf && PH.hostOn);
  if (!PH.room || none) return wrap(`<form class="pbody" id="roomf">${roomForm(none && PH.room)}</form>`);
  if (!st) return wrap(`<div class="pbody"><div class="pcard"><h2>Room ${esc(PH.room)}</h2><p class="big">${net}</p><p class="note">Keep this page open. It joins as soon as the game screen is on.</p></div></div>`);
  if (st.one) return wrap(`<div class="pbody"><section class="panel"><h2>This game is on one screen now</h2><p class="big">Everyone plays around the game screen, so you don’t need this page.</p></section></div>`);
  if (!p || PH.edit){
    let old=p?p.n:''; if (!p) try { old=localStorage.getItem('mtn-name')||''; } catch(e){}
    const note=PH.asked ? (Date.now()-PH.asked<4000?'Joining…':st.full?'This game is full. Someone at the game screen can free a spot.':'No answer from the game yet. Try Join again.') : st.full && !p ? `This game is full, with ${MAXP} players.` : p ? 'Everyone in the game sees this name.' : G.tip;
    return wrap(`<form class="pbody" id="namef"><h2>${p?'Change your name':'What’s your name?'}</h2><div class="pjoin"><input id="pname" maxlength="18" autocomplete="off" spellcheck="false" aria-label="Your name" value="${esc(cleanName(old))}"><button class="btn red big" type="submit">${p?'Save':'Join the game'}</button>${p?'<button class="btn" type="button" data-p="keep">Cancel</button>':''}</div><div class="pcard"><p id="pnote">${note}</p></div><p class="pnet">${net}</p></form>`);
  }
  if (st.v==='play'){
    const q=st.q;
    return wrap(`<div class="pbody">${lost}${q.hold?pausedBar():''}<section class="panel">${head(st)}${G.under&&q.ph==='done'?nextLine:''}${question(st)}</section>${G.under?pad(st,me)+verdict(st,me):verdict(st,me)+pad(st,me)}${q.ph==='open'?'':`<section class="panel"><h3>Scores</h3>${ranking(st,me)}${!G.under&&q.ph==='done'?nextLine:''}</section>`}</div>`);
  }
  if (st.v==='final') return wrap(`<div class="pbody">${lost}${finalBits(st,me)}<p class="pnet">${NEXTGAME}</p></div>`);
  return wrap(`<div class="pbody">${lost}<section class="panel"><span class="rn">You’re in</span><h2>${(st.held?HELD:WAITING)[0]}</h2><p class="big">${(st.held?HELD:WAITING)[1]}</p>${st.held?'':rules()}</section><section class="panel"><h3>Players</h3><p class="big">${st.players.map((x,i)=>i===me?`${esc(x.n)} (you)`:esc(x.n)).join(', ')}</p></section></div>`);
}

/* ---------- drawing ---------- */
const X={name:''};
let sig='', phase='', told='';
function render(){
  const el=$('#stage'), on=document.activeElement, tab=on && on.matches('#stage button:focus-visible:not([data-a=drop])') && Object.keys(on.dataset).map(k=>`[data-${k}="${CSS.escape(on.dataset[k])}"]`).join('');
  if (PHONE){
    const st=PH.st; V=st?{st,at:PH.at,me:PH.me}:null; if (st) newKey(st,PH.at);
    const html=phoneView(); if (html===sig) return;                       // nothing new, so don't disturb taps or typing
    const next=document.createElement('template'); next.innerHTML=html;
    const f=el.querySelector('form'), g=next.content.querySelector('form'), title=x=>x.querySelector('h2').textContent;
    sig=html;
    if (f && g && title(f)===title(g)) for (const s of ['#pnote','.pnet']){ const a=f.querySelector(s), b=g.querySelector(s); if (a && b) a.textContent=b.textContent; }   // the same form: keep what's typed
    else el.replaceChildren(next.content);
  } else {
    const st=gameState(), me=meSeat(); V={st,at:Date.now(),me}; newKey(st,V.at);
    const held=S.view==='play' && S.g.hold; topBar(S.view==='play', held, HOSTED && own() ? 'Invite · '+S.room : '');
    document.body.classList.toggle('at-home', S.view==='home');
    el.innerHTML = S.view==='play' ? (held?pausedBar():'')+playView(st,me) : S.view==='final' ? `<div class="wrap">${finalBits(st,me)}${againBar()}</div>` : S.view==='lobby' ? setupView() : homeView();
  }
  if (V && V.st.v==='play') stayAwake();
  const s=$('.sum'); if (s) for (let k=0, f=parseFloat(getComputedStyle(s).fontSize); k<4 && s.scrollWidth>s.clientWidth; k++) s.style.fontSize=(f*=.97*s.clientWidth/s.scrollWidth)+'px';   // larger text chosen in the browser: it still fits its card
  const now=V ? V.st.v+(V.st.q?V.st.q.k+V.st.q.ph:'') : '', clue=V && V.st.q && V.st.q.clue||0;
  if (G.aloud && now+clue!==told){ told=now+clue; $('#aloud').textContent = V && V.st.q ? G.aloud(V.st,V.me) : ''; }
  if (now!==phase){ phase=now; if (V && V.st.q && V.st.q.ph!=='ready') remember(V.st.q); el.scrollTop=0; const b=now && V.st.q && V.st.q.ph==='buzz' && $('.pad'); if (b) b.scrollIntoView({block:'nearest'}); }      // 3 seconds to type, so no scrolling to the keys
  if (!PHONE && S.view==='home') reelDots();
  const same=tab && !on.isConnected && el.querySelector(tab); if (same) same.focus({preventScroll:true});      // for whoever uses Tab. Not on Remove, where Enter would then remove the next player too
  paint();
}
function renderKeep(){                    // redraw without disturbing the box someone is typing in
  const f=document.activeElement, id=f && f.tagName==='INPUT' && f.closest('#stage') && f.id, v=id && f.value, at=id && f.selectionStart; render();
  const el=id && document.getElementById(id); if (el){ el.value=v; el.focus(); try { el.setSelectionRange(at,at); } catch(e){} }
}
let lastTick=0;
function paint(){                         // clocks and countdowns
  if (PHONE){ const w=$('#plost'); if (w){ const msg=!PH.up?LOST:hostQuiet()?AWAY:''; if (w.textContent!==msg) w.textContent=msg; w.hidden=!msg; } }
  const st=V && V.st, q=st && st.q; if (!q) return;
  const el=q.hold ? q.el : q.el+Date.now()-V.at;
  if (q.ph==='open' || q.ph==='buzz'){
    const gone=Date.now()-IN.t0, over=gone>=timeFor(st), clue=G.clues && q.ph==='open', all=clue?step(st.set):timeFor(st);
    const left=Math.max(0, Math.min(all, (clue?(q.clue+1)*all:all)-gone)), c=$('#clk'); if (!c) return;      // with clues the clock runs to the next one
    c.style.setProperty('--p',(left/all).toFixed(4)); const s=Math.ceil(left/1000); c.firstElementChild.textContent=s; c.classList.toggle('low',s<=3);
    if (!PHONE && s<=3 && s>0 && s!==lastTick) SFX.tick(); lastTick=s;
    if (over && !document.querySelector('.pad button[disabled]')) document.querySelectorAll('.pad button').forEach(b=>{ b.disabled=true; });
  }
  const c=$('#cnt'); if (c && q.ph==='ready'){ const s=Math.max(1,Math.ceil((READY_MS-el)/1000)); if (c.textContent!==String(s)){ c.textContent=s; if (!PHONE) SFX.tick(); } }
  const n=$('#nxt'); if (n && q.ph==='done'){ const s=Math.max(1,Math.ceil((G.showMs-el)/1000)), w=q.i+1===q.N?'Final scores':'Next '+G.one, t=q.hold?'Paused':`${w} in ${s}`; if (n.textContent!==t) n.textContent=t; }
}
setInterval(paint,100);

/* ---------- actions ---------- */
const A={
  ...FLOW,
  home:()=>{ const go=()=>{ if (S && S.view!=='home') change(()=>{ if (S.view==='play' || S.view==='final') S.resume=S.view; if (S.g) park(S); S.view='home'; }); }; if (S.view==='play') askExit(go); else go(); },
  mode:d=>{ if (WAYS[d.m]) startMode(d.m); }, resume,
  invite:()=>openInvite(inviteBox()),
  addp:()=>{ let k=1; while (S.players.some(p=>p.name.toLowerCase()==='player '+k)) k++; change(()=>{ addPlayer('Player '+k); }); const f=$('#ln'+(S.players.length-1)); if (f) f.select(); },
  set:d=>{ const ok={n:G.counts.includes(+d.v), secs:G.clocks.includes(+d.v), level:Object.hasOwn(G.levels,d.v), kind:!!G.kinds && Object.hasOwn(G.kinds.vals,d.v)}[d.k]; if (ok) change(()=>{ S.set[d.k]=d.k==='n'||d.k==='secs'?+d.v:d.v; }); },
  drop:d=>{ if (S.players[+d.i]) change(()=>{ S.players.splice(+d.i,1); }); },
  start:begin, next:nextQ, skip, hold, end:()=>askEnd(finish),
  again:begin, change:()=>{ change(()=>{ S.view='lobby'; }); $('#stage').scrollTop=0; },
  mute:()=>{ muted=!muted; render(); }, fs:fullScreen,
  ok:()=>{ const f=pending; pending=null; closeModal(); if (f) f(); }, closem:()=>{ pending=null; closeModal(); }
};
// A tap on a player's card: their buzzer, or one of their answers.
const tapCard = d => { const i=+d.b; if (d.v==null) buzz(i); else pick(i,+d.v); };
function pick(i,k){ const p=S.players[i]; if (p && G.picks && G.picks[k] && S.g && Date.now()-S.g.at>=DEAF_MS) answer(p,G.picks[k][0],Date.now()-S.g.at,keyNow()); }
function keyOf(e){                        // whose key is this, and which of theirs? A keyboard without Latin letters goes by the place of the key
  const k=(/^[a-z]$/i.test(e.key) ? e.key : (/^Key([A-Z])$/.exec(e.code)||[])[1]||'').toUpperCase(); if (!k) return null;
  for (let i=0;i<S.players.length;i++){ const j=seatKeys(i).indexOf(k); if (j>=0) return [i,j]; }
  return null;
}
// The second half of a double tap on a name, landing on the number pad. On a small screen the pad takes the place of the names, so there it can also be the tap of someone who was just too late.
const early = () => { const c=$('.cards'); return V && V.st.q && V.st.q.ph==='buzz' && Date.now()-IN.t0<(c && c.getClientRects().length ? 250 : DEAF_MS); };
const tap = d => { if (d.b!=null) tapCard(d); else if (!early()) press(d.d); };
/* In a race an answer counts on the way down, because speed counts, and so does every buzz. Otherwise it counts when the finger comes up from the same button,
   so that it can still slide off it or, on a player's own device, scroll the page. Around one screen there can be several fingers at once,
   and the page may have been drawn again in the meantime.
   from: what a press was meant for, which is what was on screen when the finger or the mouse button went down. The second half of a double
   click (inRow, see shared.js), and a press just after the screen changed by itself (moved), were meant for what was there before. The second
   half of a double click on Remove would remove whoever moved up. first: what the first press of a row was meant for. */
const ANSWER='[data-d],[data-b]', fingers=new Map(); let from=null, first=null, moved=0;
document.addEventListener('pointerdown',e=>{
  if (!inRow) first=Date.now()-moved<DEAF_MS ? '' : phase; from=inRow && e.target.closest('[data-a=drop]') ? '' : first;
  const b=e.target.closest(ANSWER); if (!b || b.disabled || b.dataset.a || e.button!==0) return;
  e.preventDefault(); unlockAudio(); if (G.race || (buzzes() && b.dataset.b!=null)) tap(b.dataset); else fingers.set(e.pointerId,{...b.dataset,phase});
});
document.addEventListener('pointerup',e=>{
  const d=fingers.get(e.pointerId), x=d && document.elementFromPoint(e.clientX,e.clientY), b=x && x.closest(ANSWER); fingers.delete(e.pointerId);
  if (b && !b.disabled && d.phase===phase && ['d','b','v'].every(k=>b.dataset[k]===d[k])) tap(d);
});
document.addEventListener('pointercancel',e=>{ fingers.delete(e.pointerId); });      // it was scrolling
document.addEventListener('click',e=>{
  const hand=!onlyClick(e), was=from; from=null;
  unlockAudio(); if (hand && was!=null && was!==phase && e.target.closest('#stage')) return;
  const d=e.target.closest(ANSWER); if (d && !d.dataset.a){ if (!d.disabled && !hand) tap(d.dataset); return; }
  const p=e.target.closest('[data-p]'); if (PHONE){ if (p){ PH.edit=p.dataset.p==='edit'; render(); if (PH.edit) $('#pname').select(); } return; }
  const b=e.target.closest('[data-a]'); if (b && !b.disabled && S && A[b.dataset.a]) A[b.dataset.a](b.dataset);
});
document.addEventListener('keydown',e=>{
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
  if (!$('#modal').hidden){ if (e.key==='Escape') A.closem(); return; }
  if ((e.key===' ' || e.key==='Enter') && e.target.closest('button,a') && e.target.matches(':focus-visible')) return;   // a button picked with Tab does its own thing
  unlockAudio();
  const d=G.key(e.key);
  if (d && canType()){ e.preventDefault(); if (!e.repeat || d==='del') press(d); return; }
  if (!PHONE && S && S.view==='play' && around()){ const k=keyOf(e); if (k){ e.preventDefault(); if (!e.repeat){ if (G.picks) pick(k[0],k[1]); else buzz(k[0]); } return; } }
  if (PHONE || !S || S.view!=='play' || e.repeat) return;
  if (e.key==='ArrowRight'){ e.preventDefault(); nextQ(); }
  else if (e.key===' ' && !own()){ e.preventDefault(); hold(); }        // on one screen, as in Cinephile. Everywhere else Space is what players buzz with
});
document.addEventListener('input',e=>{ const i=e.target.dataset && e.target.dataset.ln; if (i!=null && S.players[+i] && cleanName(e.target.value)){ S.players[+i].name=cleanName(e.target.value); save(); } });
document.addEventListener('change',e=>{ const i=e.target.dataset && e.target.dataset.ln, p=i!=null && S.players[+i]; if (p){ p.name=freeName(cleanName(e.target.value)||'Player '+(+i+1),p); e.target.value=p.name; save(); } });
document.addEventListener('submit',e=>{
  e.preventDefault(); const id=e.target.id; if (id!=='roomf' && id!=='mename' && id!=='namef') return;       // shared.js looks after the other forms
  if (id==='roomf'){
    const r=cleanCode($('#proom').value); if (r.length!==4){ toast('Room codes have 4 letters'); return; }
    location.href='../'+roomPath(r); return;
  }
  const n=cleanName($(id==='mename'?'#myname':'#pname').value); if (!n){ toast('Type your name first'); return; }
  try { localStorage.setItem('mtn-name',n); } catch(err){}
  if (id==='mename'){
    X.name=n; const p=S.players.find(x=>x.me);
    if (!p && S.players.length>=MAXP){ toast(`The game is full, with ${MAXP} players`); return; }
    change(()=>{ if (p) p.name=freeName(n,p); else addPlayer(n,{me:true}); }); return;
  }
  PH.asked=Date.now(); PH.edit=false; hi(true,n); document.activeElement.blur(); render(); setTimeout(render,4100);
});

/* ---------- boot ---------- */
const leaver = () => PHONE ? (PH.st && PH.me>=0 && !PH.st.one && PH.st.v!=='final' && !hostQuiet() ? 'player' : '')      // who would leave, see exitGuard in shared.js
  : !S ? '' : S.view==='play' ? (own()?'runs':'one') : S.view==='lobby' && own() && S.players.some(p=>!p.me && online(p)) ? 'waits' : '';
function quickGame(game){
  G=game; exitGuard(leaver); if (PHONE){ phoneBoot(); return; }
  S=load()||fresh(); if (gameOf(S.room)!==G.id) S.room=newRoom(G.id);
  try { X.name=cleanName(localStorage.getItem('mtn-name')||''); } catch(e){}
  render();
  const letGo=()=>{ if (NET.r){ NET.r.close(); NET.r=null; } S=null; V=null; };        // everything here stops without S
  takeCharge(G.id,letGo,()=>S.view==='home' && !S.resume).then(ok=>{ if (ok){ save(); netStart(); } });
}
