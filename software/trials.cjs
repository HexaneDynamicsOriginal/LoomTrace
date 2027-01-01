/* Blind eight-jumper study. The builder keeps the randomized key offline.
   Keep the operator away from the key until all raw trials have been saved. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomInt}=require('node:crypto');
const L=require('./trace.js'),grade=require('./score.cjs');
const plan=require('../examples/plan-8.json');
const requireThat=(ok,s)=>{if(!ok)throw Error(s)};
function shuffle(values){
 const a=[...values];
 for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
function make(){
 const layouts=[],seen=new Set();
 function fresh(){let v;do{v=shuffle(plan.leads);}while(seen.has(v.join()));
   seen.add(v.join());return v;}
 const baseline=fresh();
 for(let j=0;j<10;j++)layouts.push({setup:fresh(),fault:[]});
 for(let i=0;i<8;i++){
    layouts.push({setup:baseline,fault:[i]});
    for(let j=i+1;j<8;j++)layouts.push({setup:baseline,fault:[i,j]});
 }
 const batch='LT'+randomInt(100000,1000000);
 return {format:'LT-STUDY',batch,layouts:shuffle(layouts).map((x,i)=>({...x,id:batch+'-'+String(i+1).padStart(2,'0')}))};
}
function expected(x){
 const {id,setup,fault}=x;
 const rows=setup.map((a,i)=>fault.includes(i)?(fault.length===1?[]:fault.map(j=>setup[j])):[a]);
 const answers=plan.contacts.map((b,i)=>[b,fault.includes(i)?null:setup[i]]);
 return {rows,key:{id,format:'LT-KEY',answers}};
}
function verify(book){
 requireThat(book?.format==='LT-STUDY'&&/^LT[0-9]{6}$/.test(book.batch)&&Array.isArray(book.layouts)&&book.layouts.length===46,'Study file invalid');
 const seen=new Set(),base=new Set(),clean=new Set();
 for(const [i,x] of book.layouts.entries()){
  requireThat(x.id===book.batch+'-'+String(i+1).padStart(2,'0')&&Array.isArray(x.setup)&&x.setup.length===8&&plan.leads.every(a=>x.setup.includes(a)),'Study setup invalid');
  const f=x.fault;
  requireThat(Array.isArray(f)&&f.length<=2&&f.every((k,j)=>Number.isInteger(k)&&k>=0&&k<8&&(!j||f[j-1]<k)),'Bad fault plan');
  if(f.length){seen.add(f.join());base.add(x.setup.join());}else clean.add(x.setup.join());
 }
 requireThat(seen.size===36&&base.size===1&&clean.size===10&&!clean.has([...base][0]),'Incomplete or repeated trial');
}
function scoreOne(x,c){
 L.validate(c);
 requireThat(c.id===x.id&&c.source==='bench'&&c.spec===plan.spec&&c.view===plan.view&&c.revision===plan.revision&&c.idleClear&&c.runs.length===3&&!c.audit&&!c.ohms&&
  ['contacts','leads'].every(k=>JSON.stringify(c[k])===JSON.stringify(plan[k])),'Expected the raw three-pass bench capture for this trial');
 const {rows,key}=expected(x),g=grade(c,key);
 const mismatches=[];
 for(const [p,run] of c.runs.entries())for(const [i,hits] of run.entries()){
  if([...hits].sort().join()!==[...rows[i]].sort().join())mismatches.push([p+1,plan.contacts[i],rows[i],hits]);
 }
 return {id:x.id,...g.totals,errors:g.errors,mismatches,match:g.match&&!mismatches.length};
}
function summary(book,read){
 verify(book);
 let board=null;
 const trials=book.layouts.map(x=>{
  try{
   const c=read(x.id);
   const s=scoreOne(x,c);
   if(board===null)board=c.boards[0];
   requireThat(board===c.boards[0],'Reader changed during the study');
   return s;
  }catch(e){return {id:x.id,match:false,invalid:e.code==='ENOENT'?'Missing capture':e.message};}
 });
 const valid=trials.filter(t=>!t.invalid);
 const totals={};
 for(const k of ['correct','wrong','expectedHolds','unexpectedHolds'])totals[k]=valid.reduce((s,t)=>s+t[k],0);
 const assigned=totals.correct+totals.wrong;
 const all=trials.every(t=>t.match);
 return {batch:book.batch,board,planned:46,scored:valid.length,matched:trials.filter(t=>t.match).length,totals,
  precision:assigned?totals.correct/assigned:null,coverage:valid.length?assigned/(8*valid.length):null,
  allMatch:all,discrepancies:trials.filter(t=>!t.match)};
}
function save(book,dir){
 verify(book);
 const write=(name,txt)=>fs.writeFileSync(path.join(dir,name),txt,{flag:'wx'});
 fs.mkdirSync(dir);
 write('private.json',JSON.stringify(book,null,2)+'\n');
 const fields=['id',...plan.contacts,'change_after_wiring','builder_checked'];
 const rows=book.layouts.map(x=>{
  const b=x.fault.map(i=>plan.contacts[i]);
  return [x.id,...x.setup,b.length===0?'none':b.length===1?'open '+b[0]:'link '+b.join(' and '),''];
 });
 write('builder.csv',[fields,...rows].map(a=>a.join(',')).join('\r\n')+'\r\n');
 write('operator.csv',['id,setup_seconds,capture_seconds,review_seconds,manual_seconds,aborts,notes',...rows.map(r=>r[0]+',,,,,,')].join('\r\n')+'\r\n');
}
module.exports={make,expected,verify,scoreOne,summary,save};
if(require.main===module){
 const [op,dir,scans]=process.argv.slice(2);
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 try{
  if(op==='make'&&dir&&!scans){save(make(),dir);console.log('Builder only. Give the operator just operator.csv. Keep private.json and builder.csv separate.');}
  else if(op==='score'&&dir&&scans){
   const report=summary(read(path.join(dir,'private.json')),id=>read(path.join(scans,id+'.json')));
   console.log(JSON.stringify(report,null,2));
   if(!report.allMatch)process.exitCode=1;
  }else throw Error('Use make NEW_DIRECTORY or score BUILDER_DIRECTORY CAPTURES_DIRECTORY');
 }catch(e){console.error(e.message);process.exitCode=2;}
}
