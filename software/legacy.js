// LoomTrace 0.2  |  Boolean connectivity model for isolated, passive test pieces.
// Both capture arrays are indexed by receiver B. Leftmost character is round 1.
const LoomTrace = (() => {
  'use strict';
  const format = 'LT13.1';
  const eligible = [];
  for (let mask=0; mask<8192; mask++) {
    let ones=0, sum=0;
    for (let i=0; i<13; i++) if ((mask >> i)&1) { ones++; sum+=i; }
    if (ones===6 && sum%13===0) eligible.push(mask.toString(2).padStart(13,'0'));
  }
  // Using a coprime stride spreads active slots across the first eight leads.
  const words = Object.freeze(eligible.map((_,i)=>eligible[(113+89*i)%132]));
  const label=(side,i)=>side+String(i+1).padStart(3,'0');
  function check(condition, reason) { if(!condition) throw new Error(reason); }
  const validN=n=>Number.isInteger(n)&&n>=2&&n<=words.length;
  function validate(c) {
    check(c && c.format===format, 'Expected a LoomTrace LT13.1 capture.');
    const n=c.n;
    check(validN(n), 'A capture must have 2–132 channels.');
    check(c.source==='simulated' || (c.source==='pico8' && n===8), 'Unknown source or invalid Pico channel count.');
    const bits=(s,len)=>typeof s==='string' && s.length===len && !/[^01]/.test(s);
    check(bits(c.idle,n), 'Missing or malformed idle reading.');
    for(const [key,len] of [['codes',13],['sweep',n]]) {
      check(Array.isArray(c[key]) && c[key].length===n, 'Wrong number of '+key+' rows.');
      for(let j=0;j<n;j++) check(bits(c[key][j],len),'Invalid '+key+' bits at '+label('B',j)+'.');
    }
    return true;
  }
  function analyse(c) {
    validate(c);
    const n=c.n, index=new Map(words.slice(0,n).map((w,i)=>[w,i]));
    const claimed=Array(n).fill(0), swept=Array(n).fill(0);
    const rows=c.codes.map((word,j)=>{
      const hits=[];
      for (let i=0; i<n; i++) if (c.sweep[j][i]==='1') {hits.push(i); swept[i]++;}
      const code=index.has(word)?index.get(word):null;
      if(code!==null) claimed[code]++;
      return {j,word,hits,code};
    });
    for (const r of rows) {
      const {code,hits,word}=r;
      let state;
      if (c.idle.includes('1')) state='Idle fault';
      else if (!hits.length && !word.includes('1')) state='No response';
      else if (hits.length>1 || hits.some(i=>swept[i]>1) || (code!==null && claimed[code]>1)) state='Shared';
      else if (code===null) state='Invalid code';
      else if (hits.length!==1 || hits[0]!==code) state='Disagree';
      else state='Candidate';
      r.status=state;
      r.a=state==='Candidate'?code:null;
    }
    return rows;
  }
  function compare(c,ref) {
    const rows=analyse(c);
    if (!ref) return rows;
    validate(ref);
    check(c.n===ref.n && c.source===ref.source,'Reference must use the same channel count and source type.');
    const other=analyse(ref);
    check(other.every(r=>r.a!==null),'Reference held. Use a complete reference with all channels resolved.');
    for(const r of rows) if(r.a!==null) r.ref=other[r.j].a;
    return rows;
  }
  function shuffle(n,seed=16) {
    const p=Array.from({length:n},(_,i)=>i);
    let s=seed>>>0;
    for(let i=n-1;i>0;i--) {
      s=(Math.imul(1664525,s)+1013904223)>>>0;
      const j=Math.floor((s/4294967296)*(i+1));
      [p[i],p[j]]=[p[j],p[i]];
    }
    return p;
  }
  const union=(a,b)=>Array.from(a,(bit,i)=>bit==='1'||b[i]==='1'?'1':'0').join('');
  const flip=(s,i)=>s.slice(0,i)+(s[i]==='1'?'0':'1')+s.slice(i+1);
  function simulate(p, fault='clean', j=0, k=1) {
    const n=p.length;
    check(validN(n) && new Set(p).size===n && p.every(i=>Number.isInteger(i)&&i>=0&&i<n),'Invalid shuffle.');
    check([j,k].every(i=>Number.isInteger(i)&&i>=0&&i<n) && j!==k,'Select two different contacts.');
    const codes=p.map(i=>words[i]), sweep=p.map(i=>'0'.repeat(i)+'1'+'0'.repeat(n-i-1));
    let idle='0'.repeat(n);
    switch(fault) {
      case 'clean': break;
      case 'open': codes[j]='0'.repeat(13); sweep[j]='0'.repeat(n); break;
      case 'bridge':
        codes[j]=codes[k]=union(codes[j],codes[k]);
        sweep[j]=sweep[k]=union(sweep[j],sweep[k]); break;
      case 'bounce':
        codes[j]=flip(flip(codes[j],codes[j].indexOf('1')),codes[j].indexOf('0')); break;
      case 'swapped':
        [codes[j],codes[k]]=[codes[k],codes[j]]; break;
      case 'idle': idle=flip(idle,j); break;
      default: throw new Error('Unknown fault.');
    }
    return {format,source:'simulated',n,idle,codes,sweep};
  }
  function csv(c,ref) {
    const rows=compare(c,ref);
    return ['capture_source,channels,receive_B,candidate_A,status,reference_A_via_B,reference_source,code_bits,sweep_bits,idle_bits',
      ...rows.map(r=>[c.source,c.n,label('B',r.j),r.a===null?'':label('A',r.a),r.status,
        r.ref===undefined?'':label('R',r.ref),ref?ref.source:'','bits-'+r.word,'bits-'+c.sweep[r.j],'bits-'+c.idle].join(','))
    ].join('\r\n')+'\r\n';
  }
  return {words,label,validate,analyse,compare,shuffle,simulate,csv};
})();
if (typeof module!=='undefined' && module.exports) module.exports=LoomTrace;
