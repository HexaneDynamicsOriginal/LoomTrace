'use strict';
const fs=require('node:fs'),L=require('./trace.js');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const [task,...args]=process.argv.slice(2);
try{
 if(task==='report'&&[1,2].includes(args.length)){
   const record=require('./record.cjs');
   const d=L.report(record(args[0]),args[1]?record(args[1]):null);
   process.stdout.write(L.csv(d));
   console.error(d.scan.source+' | '+d.count+' distinct provisional leads | '+d.held+' held contacts | unseen: '+d.unused.join(' '));
   if(d.held||d.unused.length||!d.ref)process.exitCode=1;
 } else if(task==='legacy'&&args.length>=6){
   const [id,spec,rev,view,...files]=args;
   const d=L.legacy(files.map(read),id,spec,rev,view,require('./legacy.js'));
   process.stdout.write(JSON.stringify(d,null,2)+'\n');
 } else throw Error('Use report scan.json|sheet.csv [reference.json|donor.csv] or legacy ID SPEC REV VIEW pass1.json pass2.json');
}catch(e){console.error(e.message);process.exitCode=2;}
