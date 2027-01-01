/* LT-SHEET 1. A compact, deliberately strict spreadsheet interchange.
   Data rows never supply markup. The LT3 validator is authoritative. */
'use strict';
const Sheets = ((engine)=>{
 const requireData=(ok,s)=>{if(!ok)throw Error(s);};
 const line=(i,t)=>'Row '+i+' · '+t;
 function parse(text){
   requireData(typeof text==='string'&&text.length<=4000000,'Use a sheet under 4 MB.');
   const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
   requireData(lines.length<=5000,'Too many rows.');
   const sep=lines[0].includes('\t')?'\t':',';
   // LT IDs and measurements cannot contain quotes, newlines or delimiters.
   // Support Excel quoting and trailing empty cells in rectangular selections.
   const rows=lines.map((s,index)=>{
     const a=s.split(sep).map(v=>{
       requireData(!v.includes('"')||/^"[^"]*"$/.test(v),line(index+1,'Check the quoting or delimiter.'));
       return v.startsWith('"')?v.slice(1,-1):v;
     });
     while(a.length&&a[a.length-1]==='')a.pop();
     return a;
   });
   while(rows.length&&!rows[rows.length-1].length)rows.pop();
   let pos=0;
   function take(name,len){
     const row=rows[pos++];
     requireData(row&&row[0]===name,line(pos,'Expected '+name+'.'));
     requireData((!len||row.length===len)&&row.every(x=>x&&x.trim()===x),line(pos,'Check column count, blanks and spaces.'));
     return row.slice(1);
   }
   requireData(take('LT-SHEET',2)[0]==='1','Expected LT-SHEET version 1.');
   const [source,id,spec,revision,view,idle]=take('scan',7);
   requireData(['demo','import'].includes(source),'Use demo for simulations or import for real measurements.');
   requireData(['clear','fault'].includes(idle),'Enter a measured idle result of clear or fault.');
   const inventory=(key,max)=>{
     const [s]=take(key,2),a=s.split('|');
     requireData(a.length<=max&&a.length===new Set(a).size&&a.every(engine.valid),'Check the '+key+' inventory for duplicates, invalid IDs or excess entries.');
     return a;
   };
   const leads=inventory('leads',512),contacts=inventory('contacts',1024);
   const names=take('contact');
   requireData(names.length>=2&&names.length<=32&&names.every((s,i)=>s==='pass'+(i+1)),'Use 2–32 numbered columns starting with pass1,pass2.');
   const runs=names.map(()=>Array(contacts.length)),seen=new Set(),allowed=new Set(leads);
   for(let k=0;k<contacts.length;k++){
     const b=rows[pos]?.[0],i=contacts.indexOf(b);
     requireData(i>=0&&!seen.has(b),line(pos+1,'Expected one row per planned contact. Check missing, repeated or unknown IDs.'));
     seen.add(b);
     const cells=take(b,names.length+1);
     cells.forEach((v,j)=>{
       const hits=v==='-'?[]:v.split('|');
       requireData(hits.every(a=>allowed.has(a))&&new Set(hits).size===hits.length,line(pos,'Check '+names[j]+' for an unknown or repeated lead.'));
       runs[j][i]=hits;
     });
   }
   const c={format:'LT3',source,id,spec,revision,view,idleClear:idle==='clear',leads,contacts,runs};
   engine.validate(c);
   let ref=null;
   if(rows[pos]?.[0]==='reference'){
     const [id,spec,revision,view,document,checkedBy]=take('reference',7);
     const leads=inventory('terminals',512),pairs=new Map();
     requireData(take('contact',2)[0]==='terminal','Expected contact,terminal.');
     for(let k=0;k<contacts.length;k++){
       const b=rows[pos]?.[0];
       requireData(seen.has(b)&&!pairs.has(b),line(pos+1,'Every planned contact must occur once in the reference.'));
       const [t]=take(b,2);
       pairs.set(b,t);
     }
     ref={format:'LT-MAP',source:source==='demo'?'demo':'document',id,spec,revision,view,document,checkedBy,leads,contacts:[...pairs.keys()],terminals:[...pairs.values()]};
   }
   take('END',1);
   requireData(pos===rows.length,'Remove extra rows after END.');
   return engine.report(c,ref);
 }
 function template(n=8,example=false,reference=true){
   requireData(Number.isInteger(n)&&n>0&&n<=512&&(!example||n===8),'Choose 1 to 512 leads. The worked example has eight.');
   const ids=p=>Array.from({length:n},(_,i)=>p+String(i+1).padStart(3,'0'));
   const leads=ids('A'),contacts=ids('B'),terms=ids('J9.').map(x=>'J9.'+String(+x.slice(3)).padStart(2,'0'));
   const rows=[['LT-SHEET','1'],example?['scan','demo','Training-8','BENCH-8','A','mating','clear']:['scan','import','','','','',''],
    ['leads',leads.join('|')],['contacts',contacts.join('|')],['contact','pass1','pass2','pass3']];
   const order=[8,7,5,6,1,3,4,2];
   contacts.forEach((b,i)=>{
     const a=example?(i===2?'-':leads[order[i]-1]):'';
     rows.push([b,a,example&&i===3?'-':a,a]);
   });
   if(reference){
     rows.push(example?['reference','Training-map','BENCH-8','A','mating','FICTIONAL-01','REVIEWER']:['reference','','','','','',''],
       ['terminals',terms.join('|')],['contact','terminal']);
     contacts.forEach((b,i)=>rows.push([b,example?terms[i]:'']));
   }
   rows.push(['END']);
   return rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
 }
 function exampleCheck(){
   return {format:'LT-AUDIT',source:'demo',id:'Training-8',spec:'BENCH-8',revision:'A',view:'mating',
      record:'Separate-demo-check',pairs:[['B002','A008']]};
 }
 return {parse,template,exampleCheck};
})(typeof LT==='undefined'?require('./trace.js'):LT);
if(typeof module!=='undefined')module.exports=Sheets;
