/* Grade the current loose-end observations against a separate blind answer key.
   This intentionally ignores a reference sample. Never create the key from the scan. */
const fs=require('node:fs'),L=require('./trace.js');
function grade(scan,key){
 const d=L.report(scan);
 if(key.source!==undefined&&key.source!==(scan.source==='demo'?'demo':'independent'))
   throw Error('Key source differs from the capture');
 if(key.id!==scan.id||key.format!=='LT-KEY'||!Array.isArray(key.answers)||key.answers.length!==scan.contacts.length)
   throw Error('Key must name this capture and cover the inventory');
 const expected=new Map();
 for(const pair of key.answers){
   if(!Array.isArray(pair)||pair.length!==2||!scan.contacts.includes(pair[0])||expected.has(pair[0])||
       (pair[1]!==null&&!scan.leads.includes(pair[1])))throw Error('Invalid or duplicate answer');
   expected.set(...pair);
 }
 const totals={correct:0,wrong:0,expectedHolds:0,unexpectedHolds:0},errors=[];
 for(const r of d.readings){
   const t=expected.get(r.b);
   if(t===r.a){if(t===null)totals.expectedHolds++;else totals.correct++;}
   else {if(r.a===null)totals.unexpectedHolds++;else totals.wrong++;
     errors.push([r.b,t??'HOLD',r.a??'HOLD']);}
 }
 const {correct,wrong,unexpectedHolds}=totals;
 return {source:scan.source,id:scan.id,totals,coverage:(correct+wrong)/d.readings.length,
  precision:correct+wrong?correct/(correct+wrong):null,errors,match:wrong===0&&unexpectedHolds===0};
}
module.exports=grade;
if(require.main===module){
 try{
 if(process.argv.length!==4)throw Error('Use score.cjs scan.json|sheet.csv independent-key.json');
 const scan=require('./record.cjs')(process.argv[2]);
 const key=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
 const result=grade(scan,key);console.log(JSON.stringify(result,null,2));if(!result.match)process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
