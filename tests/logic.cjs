'use strict';
const L=require('../software/trace.js'),assert=require('node:assert/strict');
const clone=x=>JSON.parse(JSON.stringify(x));
const test=(t,m)=>assert.ok(t,m);
let total=0;
function assess(s,held){
 const d=L.report(s.c,s.ref),blocked=new Set(held);
 assert.equal(d.held,blocked.size);
 for (const [i,r] of d.readings.entries()){
  if(blocked.has(i)){assert.equal(r.a,null);assert.equal(r.ref,null);}
  else {assert.equal(r.a,s.truth[i]);assert.equal(r.ref,'R'+String(i+1).padStart(3,'0'));}
 }
 total++;
}
for(let j=0;j<1000;j++)assess(L.scenario(86,'clean',1010+j),[]);
console.log('1,000 clean 86-lead shuffles. All 86,000 simulated pairings correct.');
const s=L.scenario(86,'clean',14);
let bridges=0;
for(let i=0;i<86;i++){
 const reset=()=>{for(const p of s.c.runs)p[i]=[s.truth[i]];};
 for(const p of s.c.runs)p[i]=[];
 assess(s,[i]);reset();
 for(const p of s.c.runs){p[i]=[];assess(s,[i]);reset();}
 for(let k=0;k<i;k++){
   for(const p of s.c.runs)p[i]=p[k]=[s.truth[i],s.truth[k]];
   assess(s,[i,k]);bridges++;reset();
   for(const p of s.c.runs)p[k]=[s.truth[k]];
 }
}
assert.equal(bridges,3655);
console.log('86 opens, 258 single-visit dropouts and 3,655 two-lead bridges. Exactly the affected contacts held.');
for(let n of [8,16,86,128,256,512]){
 for(const mode of ['mixed','clean','open','bridge','flicker','branch','split','resistance','label','idle']){
   const {c,ref}=L.scenario(n,mode,1234);
   const d=L.report(c,ref);
   assert.equal(d.held,({mixed:6,clean:0,open:1,bridge:2,flicker:1,branch:0,split:2,resistance:2,label:0,idle:n})[mode]);
   assert.equal(L.csv(d).trim().split('\n').length,1+c.contacts.length);
   if(mode==='mixed'){assert.equal(d.count,n-6);assert.equal(d.readings.at(-1).ref,d.readings[6].ref);}
 }
}
console.log('60 size/case combinations. Max demo 512 leads and 513 contacts, three passes.');
const a=L.scenario(8,'clean',19);
const b=clone(a.ref);b.contacts.reverse();b.runs.forEach(p=>p.reverse());assess({...a,ref:b},[]);
const eq=clone(a.c);
eq.runs.forEach(p=>p[1]=[...p[0],...p[1]]);
assert.equal(L.report(eq,a.ref).held,2);
assert.equal(L.report(eq,a.ref).readings[0].status,'Inconsistent');
const ch=clone(a.c);ch.runs[1][1]=ch.runs[1][0];assert.equal(L.report(ch,a.ref).held,2);
const m=L.scenario(8,'resistance');
assert.equal(L.report(m.c,m.ref).readings[4].status,'Over limit');
assert.equal(L.report(m.c,m.ref).readings[5].status,'Borderline');
m.c.ohms[1].value=.4;assert.equal(L.report(m.c,m.ref).readings[5].status,'Candidate');
m.c.ohms[1].lead=m.truth[0];assert.equal(L.report(m.c,m.ref).readings[5].status,'Meter mismatch');
assert.equal(L.report(m.c,m.ref).readings[0].status,'Meter mismatch');
const h=L.scenario(8,'mixed');
for(const fn of [
 r=>r.id=h.c.id,r=>r.source='import',r=>r.revision='B',r=>r.view='wire',r=>r.spec='other',
 r=>r.contacts[0]='ABSENT',r=>r.runs[0][0]=[],r=>r.runs.pop()&&r.runs.pop(),
 r=>r.runs[0][0]=[r.leads[0],r.leads[0]],r=>r.leads.push('EXTRA'),
 r=>r.idleClear=false,r=>r.contacts[0]='=A',r=>r.contacts[0]='<svg>',r=>r.id='-SUM',r=>r.leads[0]='@BAD',
 r=>r.runs[1][0]=['GARBAGE'],r=>r.runs[2].pop(),r=>r.leads[2]=r.leads[1]
]){
 const t=clone(h.ref);fn(t);assert.throws(()=>L.report(h.c,t));
}
const det=L.report(h.c,h.ref);
for(const r of L.csv(det).split('\n').slice(1,7))test(r.includes(',"","","'),'held CSV assignment leak');
console.log('Group-wide holds, shuffled row order, meter boundaries, blank exports and 18 bad references or malformed inputs passed.');
const legacy=require('../software/legacy.js'),v=legacy.simulate(legacy.shuffle(8));
const w=L.legacy([v,v],'old','bench','A','mating',legacy);assert.equal(L.report(w).count,8);
assert.throws(()=>L.legacy([v,legacy.simulate(legacy.shuffle(8),'open')],'old','bench','A','mating',legacy));
console.log('LT13.1 conversion: clean pair accepted, unresolved capture rejected.');
let wrong=0;
for(let i=0;i<100;i++){
 const z=L.scenario(86,'label',i+1),d=L.report(z.c,z.ref);
 assert.equal(d.held,0);
 wrong+=d.readings.filter((r,k)=>r.a!==z.truth[k]).length;
 const audited=L.scenario(86,'audit',i+1);assess(audited,[0,1]);
 const unrelated=L.withAudit(z.c,{format:'LT-AUDIT',source:'demo',id:z.c.id,spec:z.c.spec,revision:z.c.revision,view:z.c.view,record:'Other-key',pairs:[[z.c.contacts[2],z.truth[2]]]});
 assert.equal(L.report(unrelated,z.ref).held,0);
}
assert.equal(wrong,200);
console.log('Negative control: 100 persistent two-label swaps yielded 200 wrong candidates with zero holds. Physical audit required.');
console.log('100 of 100 same swaps held both leads when the independent check included a swapped contact. Checking an unaffected one missed all 100.');
console.log('Ideal observations only. No hardware or Chiron measurements.');
const z=L.scenario(86,'audit'),aud=L.report(z.c,z.ref);
assert.equal(aud.held,2);assert(aud.readings.slice(0,2).every(r=>r.status==='Audit conflict'&&!r.a&&!r.ref));
const map=require('../examples/document-demo.json'),testScan=require('../examples/tester-demo.json');
const checkFile=require('../examples/check-demo.json');
const checked=L.withAudit(testScan,checkFile);
assert.equal(L.report(checked,map).held,3);
assert.equal(testScan.audit,undefined);
assert.throws(()=>L.withAudit(checked,checkFile));
for(const [k,v] of Object.entries({id:'other',spec:'other',revision:'other',view:'wire',source:'independent',pairs:[],record:testScan.id})){
 assert.throws(()=>L.withAudit(testScan,{...checkFile,[k]:v}));
}
const mapped=L.report(testScan,map);
assert.equal(mapped.held,1);assert.equal(mapped.readings[1].ref,'J9.02');
assert.throws(()=>L.report(testScan,{...map,terminals:map.terminals.slice(1)}));
assert.throws(()=>L.report(testScan,{...map,checkedBy:'=invalid'}));
assert.throws(()=>L.report(testScan,{...map,source:'document'}));
const rtest=clone(z.c);rtest.audit.pairs.push(rtest.audit.pairs[0]);assert.throws(()=>L.report(rtest));
console.log('Independent-key example held both swapped channels. Document import and rejection tests passed.');
const grade=require('../software/score.cjs'),key=require('../examples/blind-key-demo.json'),trial=require('../examples/rehearsal.json');
assert.equal(grade(trial,key).totals.correct,8);
const bad=clone(key);bad.answers[0][1]='A002';bad.answers[1][1]=null;
assert.equal(grade(trial,bad).totals.wrong,2);
const idle=grade({...trial,idleClear:false},key);assert.equal(idle.precision,null);assert.equal(idle.totals.unexpectedHolds,8);
console.log('Blind scoring: correct, wrong, overconfident and all-held capture cases passed.');
const savedDemo=require('../examples/mixed-86.json'),savedRef=require('../examples/reference-86.json');
const savedCsv=require('node:fs').readFileSync(__dirname+'/../examples/review-86.csv','utf8');
assert.equal(L.csv(L.report(savedDemo,savedRef)).replaceAll('\r\n','\n'),savedCsv.replaceAll('\r\n','\n'));
