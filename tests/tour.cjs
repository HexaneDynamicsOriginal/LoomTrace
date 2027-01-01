// Exercise the actual offline HTML bundle without a browser. No layout assertions.
const vm=require('node:vm'),fs=require('node:fs'),a=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../LoomTrace-Guided.html','utf8');
const ids={};
for(const x of html.matchAll(/ id="([a-zA-Z]+)"/g)){
  a(!ids[x[1]]);
  ids[x[1]]={textContent:'',hidden:false,value:'',files:[],querySelector:()=>null,
    showModal(){this.open=true;},close(){this.open=false;}};
}
const get=id=>{a(ids[id],id);return ids[id];};
let blob;
const document={getElementById:get,createElement:()=>({click(){},remove(){}}),body:{append(){},classList:{remove(){}}}};
const window={print(){}};
ids.size.value='86';ids.mode.value='mixed';
const ctx=vm.createContext({Blob,URL:{createObjectURL:b=>{blob=b;return 'mock';},revokeObjectURL(){}},setTimeout:f=>f(),document,window});
for(const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(s[1],ctx);
const n=()=>ids.rows.innerHTML.match(/data-idx=/g)?.length||0;

for(const [i,status] of ['Observed','Candidate','Changed','No path','Audit conflict','Candidate'].entries()){
 a.equal(n(),8); a.equal(ids.status.textContent,status);a(ids.position.textContent.includes((i+1)+' OF 6'));
 ids.next.onclick();
}
a.equal(ids.status.textContent,'Observed');
ids.next.onclick();ids.back.onclick();a.equal(ids.status.textContent,'Observed');
ids.free.onclick();a.equal(ids.status.textContent,'Candidate');a(!ids.rows.inert);
ids.reset.onclick();a.equal(n(),87);console.log('Six steps, replay, back, workshop handoff and reset passed in bundled JavaScript with DOM stubs.');
