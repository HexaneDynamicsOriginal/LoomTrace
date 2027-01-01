// Exercise the actual offline HTML bundle without a browser. No layout assertions.
const vm=require('node:vm'),fs=require('node:fs'),a=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../LoomTrace-Workshop.html','utf8');
const ids={};
for(const x of html.matchAll(/ id="([a-zA-Z]+)"/g)){
  a(!ids[x[1]]);
  ids[x[1]]={textContent:'',hidden:false,value:'',files:[],querySelector:()=>null,
    showModal(){this.open=true;},close(){this.open=false;}};
}
const get=id=>{a(ids[id],id);return ids[id];};
let blob;
const document={getElementById:get,createElement:()=>({click(){},remove(){}}),body:{append(){}}};
const window={print(){}};
ids.size.value='86';ids.mode.value='mixed';
const ctx=vm.createContext({Blob,URL:{createObjectURL:b=>{blob=b;return 'mock';},revokeObjectURL(){}},setTimeout:f=>f(),document,window});
for(const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(s[1],ctx);
const n=()=>ids.rows.innerHTML.match(/data-idx=/g)?.length||0;
async function upload(name,isref=false,ok=true){
  (isref?ids.refBtn:ids.load).onclick();ids.paste.value=JSON.stringify(require('../examples/'+name+'.json'));ids.checked.checked=ok;
  await ids.read.onclick();
}
(async()=>{
 a.equal(n(),87);a.equal(ids.status.textContent,'Shared leads');
 ids.filter.value='held';ids.filter.onchange();a.equal(n(),6);
 ids.strip.onclick({target:{dataset:{index:'6'}}});a.equal(ids.contact.textContent,'B007');
 a(ids.group.textContent.includes('B087'));
 ids.q.value='B003';ids.q.oninput();a.equal(n(),1);a.equal(ids.contact.textContent,'B003');
 ids.q.value='';ids.q.oninput();a.equal(n(),87);
 ids.svg.onclick();const svg=await blob.text();a(svg.includes('B087'));a(!svg.includes('undefined'));
 ids.print.onclick();a(ids.allprint.innerHTML.includes('B087'));
 ids.csv.onclick();a((await blob.text()).includes(',"Shared leads","","",'));
 ids.size.value='512';ids.size.onchange();a.equal(n(),513);
 ids.mode.value='label';ids.mode.onchange();a.equal(ids.warning.hidden,false);
 ids.mode.value='audit';ids.mode.onchange();a.equal(ids.status.textContent,'Audit conflict');
 await upload('tester-demo');a.equal(n(),8);a(ids.controls.hidden);
 await upload('document-demo',true,false);a(ids.error.textContent.includes('Confirm'));
 await upload('document-demo',true);a(ids.rows.innerHTML.includes('J9.02'));a(ids.refTitle.textContent.includes('FICTIONAL'));
 ids.auditBtn.onclick();ids.paste.value=JSON.stringify(require('../examples/check-demo.json'));ids.checked.checked=true;
 await ids.read.onclick();a.equal(ids.status.textContent,'Audit conflict');a(ids.auditBtn.hidden);
 a(ids.auditSummary.textContent.includes('1 of 8'));a(ids.refTitle.textContent.includes('FICTIONAL'));
 ids.save.onclick();a.equal(JSON.parse(await blob.text()).audit.record,'Demo-spot-check');
 ids.refBtn.onclick();await upload('reference-86',true);a(ids.error.textContent.includes('differs'));
 ids.cancel.onclick();ids.reset.onclick();a(!ids.controls.hidden);
 console.log('Offline bundle logic: demo, holds, search controls, 513 contacts, diagram, CSV, print data, check attachment, save, document and rejection checks passed (DOM stubs only).');
})().catch(e=>{console.error(e);process.exitCode=1;});
