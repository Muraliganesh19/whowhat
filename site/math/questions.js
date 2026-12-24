// The sums for Math Battle. Each one is built as a small tree, so the brackets, the answer and the worked steps
// all come from the same place and can't disagree. The page loads this as a plain script, and the tests load it in Node.
const SUMS = (() => {
  const RANK = {'+':1, '−':1, '×':2, '÷':2, '²':3};
  const NAME = {'²':'Orders', '×':'Multiply', '÷':'Divide', '+':'Add', '−':'Subtract'};
  const n = (lo,hi) => lo+Math.floor(Math.random()*(hi-lo+1));
  const op = (o,l,r) => ({o,l,r});
  const add=(l,r)=>op('+',l,r), sub=(l,r)=>op('−',l,r), mul=(l,r)=>op('×',l,r), div=(l,r)=>op('÷',l,r), sq=l=>op('²',l);
  const over = f => { const d=n(2,6); return f(d*n(2,9),d); };                  // a division that comes out whole

  // Every pattern needs the BODMAS order somewhere. Just reading left to right often gives a wrong answer.
  const PATTERNS = {
    easy: [                                                                    // two operations
      () => add(n(2,12), mul(n(2,9),n(2,9))),
      () => add(mul(n(2,9),n(2,9)), n(2,12)),
      () => sub(mul(n(3,9),n(2,9)), n(2,12)),
      () => sub(n(20,60), mul(n(2,9),n(2,6))),
      () => mul(add(n(2,9),n(2,9)), n(2,6)),
      () => mul(sub(n(6,15),n(2,5)), n(2,6)),
      () => mul(n(2,6), add(n(2,8),n(2,8))),
      () => over((a,d) => add(n(2,20), div(a,d))),
      () => over((a,d) => sub(n(10,30), div(a,d))),
      () => over((a,d) => { const x=n(2,a-2); return div(add(x,a-x), d); }),
      () => sub(n(15,40), add(n(2,9),n(2,9)))
    ],
    tricky: [                                                                  // three operations, or a square
      () => sub(add(n(2,12), mul(n(2,9),n(2,9))), n(2,9)),
      () => add(mul(n(2,9),n(2,9)), mul(n(2,9),n(2,9))),
      () => over((a,d) => sub(mul(n(4,9),n(3,9)), div(a,d))),
      () => over((a,d) => add(sub(n(12,30), div(a,d)), n(2,12))),
      () => over((a,d) => mul(div(a,d), n(2,6))),                               // equal rank: left to right
      () => add(sub(n(10,30),n(2,9)), mul(n(2,6),n(2,6))),
      () => sub(mul(add(n(2,8),n(2,8)), n(2,5)), n(2,12)),
      () => mul(add(n(2,6),n(2,6)), sub(n(6,12),n(2,5))),
      () => add(sq(n(2,9)), mul(n(2,9),n(2,6))),
      () => sub(sq(n(5,10)), mul(n(2,6),n(2,4))),
      () => add(n(2,20), sq(sub(n(6,12),n(2,5)))),
      () => over((a,d) => add(sq(n(2,8)), div(a,d))),
      () => mul(n(2,4), sq(n(2,5)))
    ]
  };

  const calc = t => { if (typeof t==='number') return t; const a=calc(t.l), b=t.o==='²'?2:calc(t.r); return {'+':a+b, '−':a-b, '×':a*b, '÷':a/b, '²':a*a}[t.o]; };
  const parts = t => typeof t==='number' ? [t] : [calc(t), ...parts(t.l), ...(t.o==='²' ? [] : parts(t.r))];
  // A side needs brackets when its operation ranks lower, and on the right also when it ranks the same: 9 − (4 + 2)
  const wraps = (t,side) => { const c=t[side]; return typeof c!=='number' && (RANK[c.o]<RANK[t.o] || (side==='r' && RANK[c.o]===RANK[t.o]) || (t.o==='²')); };
  const show = t => { if (typeof t==='number') return String(t); const s=k=>wraps(t,k)?`(${show(t[k])})`:show(t[k]); return t.o==='²' ? s('l')+'²' : `${s('l')} ${t.o} ${s('r')}`; };

  // One BODMAS step at a time: the deepest brackets first, then orders, then × and ÷, then + and −, left to right.
  function steps(tree){
    const out=[]; let t=tree;
    while (typeof t!=='number'){
      let best=null, seen=0;
      const look=(x,depth,put)=>{
        if (typeof x==='number') return;
        look(x.l, depth+(wraps(x,'l')?1:0), v=>put({...x,l:v}));
        const at=seen++;
        if (x.o!=='²') look(x.r, depth+(wraps(x,'r')?1:0), v=>put({...x,r:v}));
        if (typeof x.l==='number' && (x.o==='²' || typeof x.r==='number')){
          const c={depth, rank:RANK[x.o], at, x, put};
          if (!best || c.depth>best.depth || (c.depth===best.depth && (c.rank>best.rank || (c.rank===best.rank && c.at<best.at)))) best=c;
        }
      };
      look(t,0,v=>v);
      t=best.put(calc(best.x));
      out.push({r:best.depth ? 'Brackets' : NAME[best.x.o], t:show(t)});
    }
    return out;
  }

  function one(level){
    const P=PATTERNS[level]||PATTERNS.easy, max=level==='tricky'?200:100;
    for (;;){
      const t=P[Math.floor(Math.random()*P.length)]();
      if (parts(t).every(x=>Number.isInteger(x) && x>=1 && x<=max)) return {t:show(t), a:calc(t), steps:steps(t)};   // whole numbers all the way through
    }
  }
  function make(count,level,not=[]){ const out=[]; while (out.length<count){ const s=one(level); if (!not.includes(s.t) && !out.some(x=>x.t===s.t)) out.push(s); } return out; }
  return {make};
})();
if (typeof module!=='undefined') module.exports=SUMS;
