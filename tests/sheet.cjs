const a=require('node:assert/strict'),fs=require('node:fs');
const L=require('../software/trace.js'),S=require('../software/sheet.js');
const sample=S.template(8,true),rows=sample.trim().split('\r\n');
a.equal(sample,fs.readFileSync(__dirname+'/../examples/sheet-demo.csv','utf8').replace(/\r?\n/g,'\r\n'));
a.equal(S.template(8),fs.readFileSync(__dirname+'/../examples/sheet-blank.csv','utf8').replace(/\r?\n/g,'\r\n'));
for(const text of [sample,'\uFEFF'+sample,sample.replaceAll(',','\t'),
 rows.map(x=>x+','.repeat(7-x.split(',').length)).join('\n'),
 rows.map(x=>'"'+x.split(',').join('","')+'"').join('\n'),
 [...rows.slice(0,5),...rows.slice(5,13).reverse(),...rows.slice(13,16),...rows.slice(16,24).reverse(),'END'].join('\n')]){
 const d=S.parse(text);
 a.equal(d.count,6);a.equal(d.held,2);a.deepEqual(d.unused,['A005']);
 a.equal(d.readings[1].ref,'J9.02');a.equal(d.readings[1].a,'A007');
 a.equal(d.readings[2].status,'No path');a.equal(d.readings[3].status,'Changed');
 a.deepEqual(L.queue(d).map(t=>t.group),['B003','B004','A005']);
 a(!L.queueCSV(d).includes('J9.'));
}
const noRef=S.parse(S.template(8,true,false));
a.equal(noRef.readings[1].ref,null);a.equal(noRef.readings[1].status,'Observed');
a.equal(S.parse(sample.replace('scan,demo','scan,import')).ref.source,'document');
const idle=S.parse(sample.replace('mating,clear','mating,fault'));
a.equal(idle.held,8);a.equal(L.queue(idle).length,1);
const remap=sample.replace('B002,A007,A007,A007','B002,A007|A008,A008|A007,A007|A008').replace('B001,A008,A008,A008','B001,A007|A008,A007|A008,A007|A008');
a.equal(L.queue(S.parse(remap))[0].group,'B001|B002');
const fails=[
 ['LT-SHEET,1','LT-SHEET,2'],['scan,demo','scan,bench'],['Training-8','Training-map'],
 ['A,mating,clear','A,mating,'],['A,mating,clear','A,mating,unknown'],
 ['B002,A007','B001,A007'],['A007,A007','A007,'],['B002,A007','B002,AX'],
 ['B002,A007','B002,A007|A007'],['B002,A007','B002, A007'],['B002,A007','B002,=A007'],
 ['pass2','pass3'],['pass2,pass3',''],['B004,A006,-,A006','B004,A006,-,'],
 ['B003,-,-,-\r\n',''],['terminals,J9.01','terminals,J9.02'],['B002,J9.02','B002,J9.01'],
 ['B002,J9.02','B001,J9.02'],['B002,J9.02','B002,<svg>'],['REVIEWER','@name'],
 ['mating,FICTIONAL','wire,FICTIONAL'],['A,mating,FICTIONAL','B,mating,FICTIONAL'],
 ['Training-map,BENCH-8','Training-map,OTHER'],['B001|B002','B001|B001'],['A001|A002','A001|A001'],
 ['END',''],['END','END\nunknown,1'],['B002,A007','B002,"A007'],['A007,A007','A007,A007,A007']
];
for(const [s,b] of fails){
 const t=sample.replace(s,b);a.notEqual(t,s);a.throws(()=>S.parse(t),Error,s);
}
a.throws(()=>S.parse(S.template(8)));a.throws(()=>S.template(513));
for(const n of [1,8,86,512]){
 const ids=Array.from({length:n},(_,i)=>String(i+1).padStart(3,'0'));
 let f=S.template(n,false,false).replace('scan,import,,,,,','scan,demo,X,B,A,mating,clear');
 f=f.replace(/^B(\d+),,,\r?$/gm,'B$1,A$1,A$1,A$1');
 a.equal(S.parse(f).count,ids.length);
}
console.log('Worksheets: CSV, TSV, BOM, quoted cells, padded rows and shuffled contacts agree. 29 invalid changes and incomplete templates rejected. Sizes 1, 8, 86, 512 passed.');
