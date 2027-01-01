'use strict';
const t=require('../software/trials.cjs'),p=require('../examples/plan-8.json');
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const book=t.make();
function fake(id){
 const x=book.layouts.find(r=>r.id===id),r=x.setup.map(v=>[v]);
 if(x.fault.length===1)r[x.fault[0]]=[];
 if(x.fault.length===2){
   const [i,j]=x.fault;r[i]=r[j]=[x.setup[j],x.setup[i]];
 }
 return {...p,format:'LT3',source:'bench',boards:['0000000000000001'],fixtureChecked:true,id,idleClear:true,runs:[r,r,r]};
}
const g=t.summary(book,fake);
a.equal(g.allMatch,true);a.equal(g.matched,46);a.equal(g.totals.correct,304);a.equal(g.totals.expectedHolds,64);
const x=book.layouts.find(x=>x.fault.length===2),c=fake(x.id);
for(const i of x.fault)c.runs[0][i]=[];
const z=t.scoreOne(x,c);a.equal(z.wrong,0);a.equal(z.mismatches.length,6);a.equal(z.match,false);
let i=0;
const f=t.summary(book,id=>{const c=fake(id);switch(++i){
 case 1:throw Object.assign(Error('absent'),{code:'ENOENT'});
 case 2:c.source='demo';break;
 case 3:c.id='other';break;
 case 5:c.boards[0]='changed';break;
 case 6:c.audit={record:'ok',pairs:[[p.contacts[0],p.leads[0]]]};break;
}return c;});
a.equal(f.scored,41);a.equal(f.matched,41);a(!f.allMatch);
a.throws(()=>t.verify({...book,layouts:book.layouts.slice(1)}));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'LT-'));
try{
 t.save(book,path.join(dir,'study'));a.throws(()=>t.save(book,path.join(dir,'study')));
 const op=fs.readFileSync(path.join(dir,'study','operator.csv'),'utf8');a(!/A00|B00|link |open /.test(op));a.equal(op.trim().split('\n').length,47);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Blind trial generator and scorer: 46 synthetic trials, 304 assignments and 64 holds. Wrong fault shape, missing data, wrong ID, demo, audit and board change flagged.');
