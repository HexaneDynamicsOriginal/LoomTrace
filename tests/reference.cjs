'use strict';
const a=require('node:assert/strict'),L=require('../software/trace.js');
const c=L.scenario(86,'clean'),copy=x=>JSON.parse(JSON.stringify(x));
for(let i=0;i<86;i++){
 for(const flag of ['missing','changed','open']){
  const x=copy(c.ref);
  if(flag==='missing'){x.contacts.splice(i,1);x.runs.forEach(p=>p.splice(i,1));}
  if(flag==='changed')x.runs[1][i]=[];
  if(flag==='open')x.runs.forEach(p=>p[i]=[]);
  const d=L.inspectReference(c.c,x);
  a(!d.ok);a(d.issues.some(s=>s.items.includes(c.c.contacts[i])));
  a.throws(()=>L.report(c.c,x),e=>e.issues.length>0);
 }
}
const bad=copy(c.ref);
bad.contacts[2]='X21';bad.spec='A133';bad.revision='B';bad.view='wire';
bad.runs[0][4]=[];bad.runs.forEach(p=>p[3]=[]);
const d=L.inspectReference(c.c,bad);
a.equal(d.issues.length,8);
a(d.issues.some(s=>s.issue==='Unseen reference leads'&&s.items[0]==='R004'));
a(!d.issues.some(s=>s.items.includes('A001')));
a.throws(()=>L.report(c.c,bad));
a(L.inspectReference(c.c,c.ref).ok);a.equal(L.report(c.c,c.ref).count,86);
console.log('Reference preflight: 258 missing, changed or open donor paths blocked. Eight simultaneous issues reported together. Original comparison remained intact.');
