'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
function run(name,args,code=0){
 const r=spawnSync(process.execPath,['software/'+name+'.cjs',...args],{cwd:root,encoding:'utf8'});
 assert.equal(r.status,code,r.stderr);
 if(code===2)assert.equal(r.stdout,'');
 return r;
}
const sheet='examples/reader-demo.csv',key='examples/reader-key-demo.json',ref='examples/reader-reference-demo.json';
const result=JSON.parse(run('score',[sheet,key]).stdout);
assert.equal(result.match,true);
assert.equal(result.source,'demo');
assert.deepEqual(result.totals,{correct:6,wrong:0,expectedHolds:2,unexpectedHolds:0});
assert.match(run('cli',['report',sheet,ref],1).stdout,/A007.*J9\.02/);
assert.match(run('score',['examples/sheet-demo.csv',key],2).stderr,/scan-only/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lt16-check-'));
try {
 function save(file,content){const p=path.join(dir,file);fs.writeFileSync(p,content);return p;}
 const text=fs.readFileSync(path.join(root,sheet),'utf8');
 const imported=save('trial.csv',text.replace('scan,demo','scan,import'));
 assert.match(run('score',[imported,key],2).stderr,/source/);
 assert.match(run('cli',['report',imported,ref],2).stderr,/Source differs/);
 const wrong=save('wrong.csv',text.replaceAll('A008','TEMP').replaceAll('A007','A008').replaceAll('TEMP','A007'));
 assert.equal(JSON.parse(run('score',[wrong,key],1).stdout).totals.wrong,2);
 const clean=text.replace('B003,-,-,-','B003,A005,A005,A005').replace('B004,A006,-,A006','B004,A006,A006,A006');
 const donor=save('donor.tsv','\ufeff'+clean.replace('Practice01','FixtureB').replaceAll(',','\t'));
 assert.match(run('cli',['report',save('clean.csv',clean),donor]).stderr,/0 held/);
 assert.match(run('cli',['report',donor,sheet],2).stderr,/Reference rejected/);
 run('score',[save('cut.csv',text.slice(0,text.indexOf('END'))),key],2);
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log('Reader sheet CLI: six correct, two expected holds. Swapped leads, wrong key source, embedded map, incomplete scan and defective donor detected.');
