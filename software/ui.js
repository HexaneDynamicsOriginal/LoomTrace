'use strict';
const $=k=>document.getElementById(k);
let report,selected=0,seed=742,live=false,fileMode="scan",subset=[],original;
const descriptions={
 'Audit conflict':'An independent observation conflicts with this group or claims its lead elsewhere. Recheck both physical labels.',
 'Candidate':'Repeated observations agree with the complete contact group on the reference. Verify labels and sample compatibility independently.',
 'Observed':'One loose end responded consistently. No reference terminal is assigned.',
 'Changed':'At least one contact in this group changed between visits. Inspect the fixture and repeat the measurement.',
 'Shared leads':'More than one lead responded. This may be a splice, bridge or fixture problem. Individual assignments are ambiguous.',
 'No path':'No lead responded. Check access, the probe and fixture contact before suspecting a broken wire.',
 'Inconsistent':'The same leads appear in incompatible groups. The observations do not describe a stable passive network.',
 'Net differs':'The contact group differs from the reference. Check the whole branch before assigning any terminal.',
 'Branch review':'One lead reaches several contacts. A matching complete reference is required to review this branch.',
 'Idle fault':'At least one input was active at rest. Reject the entire capture.',
 'Over limit':'Even the lower end of the supplied resistance interval exceeds the supplied limit.',
 'Borderline':'The uncertainty interval crosses the supplied limit. Repeat with a suitable instrument.',
 'Meter mismatch':'The supplied resistance pair disagrees with the observed path. Verify sample and measurement IDs.'
};
function elide(s,n=11){return s.length>n?s.slice(0,n-3)+'…'+s.slice(-2):s;}
function detail(){
 const r=report.readings[selected], color=r.held?'#ff9b69':'#80dfc5';
 $('contact').textContent=r.b;$('status').textContent=r.status;
 $('status').className='pill'+(r.held?'':' ok');
 $('stable').textContent=r.stable?'Same each pass':'Varies by pass';
 $('passes').innerHTML=r.passes.map((p,i)=>'<div class="pass"><span>PASS '+(i+1)+'</span>'+(p.join(' + ')||'No hit')+'</div>').join('');
 const m=r.meter;
 $('meter').textContent=m?m.method+' · '+m.value+' ± '+m.u+' Ω · max '+m.max+' Ω · '+r.quality+' · '+m.instrument+' / '+m.rule:'';
 $('reason').textContent=descriptions[r.status]+(r.audit?' Separate check '+report.scan.audit.record+' expected '+r.audit+'.':'');
 $('group').textContent=r.net.contacts.length>1?'Observed group · '+r.net.contacts.slice(0,10).join(' / ')+(r.net.contacts.length>10?' …':''):'';
 const txt=(x,y,s,fill='#e7f1ef',size=14)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+fill+'" font-size="'+size+'">'+s+'</text>';
 const node=(x,y,label,stroke)=>'<rect x="'+(x-49)+'" y="'+(y-17)+'" width="98" height="34" rx="6" fill="#203e3b" stroke="'+stroke+'"/>'+txt(x,y+5,elide(label),stroke);
 let svg='<svg viewBox="0 0 460 172" role="img" aria-label="Observed paths for '+r.b+'" font-family="monospace">'+txt(56,16,'RAW LEADS','#a1c0ba',12)+txt(230,16,'CONTACT','#a1c0ba',12)+txt(404,16,'REFERENCE','#a1c0ba',12);
 const hits=r.hits.length<=3?r.hits:[...r.hits.slice(0,2),'+'+(r.hits.length-2)+' more'];
 hits.forEach((s,i)=>{
   const y=98+(i-(hits.length-1)/2)*48;
   svg+='<path d="M105 '+y+' C145 '+y+' 140 98 181 98" stroke="'+color+'" fill="none" stroke-width="2.5" '+(r.held?'stroke-dasharray="6 4"':'')+'/>'+node(56,y,s,color);
 });
 if(!hits.length)svg+=node(56,98,'No hit',color);
 svg+=node(230,98,r.b,'#edf3ee')+node(404,98,r.ref||'—',r.ref?color:'#92a9a3');
 if(r.ref)svg+='<path d="M279 98 H355" stroke="'+color+'" stroke-width="2.5" stroke-dasharray="4 4"/>';
 else svg+=txt(317,104,r.held?'×':'?',color,22);
 $('plot').innerHTML=svg+'</svg>';
}
function renderTable(follow=true){
 const fl=$('filter').value,q=$('q').value.trim().toLowerCase(),d=report;
 subset=d.readings.map((r,i)=>({r,i})).filter(({r})=>
   (fl==='all'||(fl==='held'&&r.held)||(fl==='clear'&&!r.held)||(fl==='group'&&r.net.contacts.length>1)||(fl==='ohms'&&r.meter))
   && (!q||[r.b,r.ref||'',...r.hits,r.status].some(t=>t.toLowerCase().includes(q))));
 if(!subset.some(x=>x.i===selected)&&subset.length)selected=subset[0].i;
 $('rows').innerHTML=subset.map(({r,i})=>'<tr data-idx="'+i+'" class="'+(selected===i?'focus':'')+'"><td><button title="'+r.b+'">'+elide(r.b,14)+'</button></td><td title="'+(r.a||'')+'">'+elide(r.a||'—',13)+'</td><td title="'+(r.ref||'')+'">'+elide(r.ref||'—',13)+'</td><td><span class="decision '+(r.held?'warn':'')+'">'+r.status+'</span></td></tr>').join('')||'<tr><td colspan="4">No matching contacts</td></tr>';
 $('shown').textContent=subset.length+' of '+d.readings.length+' shown';
 $('strip').innerHTML=d.readings.map((r,i)=>'<button data-index="'+i+'" class="'+(r.held?'hold ':'')+(i===selected?'current':'')+'" title="'+r.b+' · '+r.status+'" aria-label="Show '+r.b+' '+r.status+'"></button>').join('');
 const tr=$('rows').querySelector('.focus');
 if(follow&&tr){
   const panel=$('scroll'),a=panel.getBoundingClientRect(),b=tr.getBoundingClientRect();
   if(b.top<a.top+36||b.bottom>a.bottom)panel.scrollTop+=b.top-a.top-37;
 }
 detail();
}
function render(){
 const d=report,c=d.scan,f=d.ref;
 $('controls').hidden=live;$('reset').hidden=!live;
 $('source').textContent=c.source==='demo'?'Simulated':c.source==='bench'?'Bench · unverified':'Imported · unverified';
 $('caption').textContent=c.source==='demo'?'Fictional data. Select a contact to see the evidence behind its decision.':'Read-only capture. Contact labels and fixture identity require independent checks.';
 $('warning').hidden=true;
 if(c.source==="demo"&&!c.audit&&c.id.startsWith("Example-label-")){
   $('warning').textContent='Blind spot reproduced. B001 and B002 have consistently swapped labels. Both look valid to the software. Check a separate physical key.';
   $('warning').hidden=false;
 }
 const n=(v,label,cl='')=>'<div class="metric"><b class="'+cl+'">'+v+'</b>'+label+'</div>';
 $('numbers').innerHTML=n(c.leads.length,'loose ends')+n(d.count,f?'paired leads':'observed leads','good')+n(d.held,'held contacts',d.held?'alert':'')+n(c.runs.length,'passes');
 $('runid').textContent=c.spec+' · Rev '+c.revision+' · '+c.view+' view';
 $('rowcount').textContent=c.contacts.length+' contacts';
 $('legend').textContent='One bar per contact · Orange means hold'+(c.contacts.length!==c.leads.length?' · Branches can add contacts':'');
 $('unseen').textContent='Unseen leads · '+(d.unused.slice(0,5).join(', ')||'None')+(d.unused.length>5?' +'+(d.unused.length-5):'');
 const audit=c.audit;
 $('auditBtn').hidden=!!audit||!live;
 $('auditSummary').textContent=audit?'Separate check '+audit.record+' · '+audit.pairs.length+' of '+c.contacts.length+' contacts checked. Review all conflicts.':(live?'No separate check attached.':'');
 $('auditSummary').hidden=!$('auditSummary').textContent;
 $('refTitle').textContent=f?(f.format==='LT-MAP'?'Document · '+f.document+' / '+f.checkedBy:'Reference · '+f.id):'No reference loaded';
 $('refInfo').textContent=f?'Contact IDs link the two samples. A matching row is a candidate for independent review.':'Load an independently checked reference with the same revision, contact inventory and view.';
 $('refBtn').textContent=f?'Detach reference':live?'Load reference':'Attach example';
 $('q').value='';$('filter').value='all';$('scroll').scrollTop=0;
 renderTable();
}
function demo(){
 const x=LT.scenario(+$('size').value,$('mode').value,seed);
 original=x.ref;report=LT.report(x.c,x.ref);live=false;
 selected=({open:2,flicker:3,branch:6,split:6,resistance:4})[$('mode').value]||0;render();
}
function diagram(d){
 const c=d.scan;
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1330" height="'+(144+35*d.readings.length)+'" font-family="monospace"><rect width="100%" height="100%" fill="#fafbf8"/>';
 const text=(x,y,t,col='#213837',sz=13)=>'<text x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+col+'">'+t+'</text>';
 svg+=text(26,32,'LoomTrace  /  '+c.source+'  /  '+c.id+'  /  provisional connectivity',undefined,20);
 svg+=text(26,58,c.spec+'  /  '+c.revision+'  /  '+c.view+'  /  Ref '+(d.ref?.id||'none')+'  /  One row per contact. Repeated leads indicate branches. No pinout approval.');
 svg+=text(30,95,'CURRENT LEAD')+text(462,95,'COMMON CONTACT')+text(893,95,'REFERENCE LEAD')+text(1190,95,'DECISION');
 d.readings.forEach((r,i)=>{
   const y=126+i*35,cl=r.held?'#ae4321':'#0a745e';
   if(i%2===0)svg+='<rect x="15" y="'+(y-21)+'" width="1300" height="32" rx="3" fill="#edf2ef"/>';
   if(r.a)svg+='<path d="M353 '+(y-4)+'h92" stroke="'+cl+'" stroke-width="2"/>';
   if(r.ref)svg+='<path d="M785 '+(y-4)+'h90" stroke="'+cl+'" stroke-width="2" stroke-dasharray="5 3"/>';
   svg+=text(30,y,r.a||'—',cl,12)+text(462,y,r.b,undefined,12)+text(893,y,r.ref||'—',cl,11)+text(1190,y,r.status,cl,12);
 });
 return svg+'</svg>';
}
function download(ext,raw){
 const url=URL.createObjectURL(new Blob([raw],{type:ext==='csv'?'text/csv;charset=utf-8':ext==='json'?'application/json':'image/svg+xml'}));
 const a=document.createElement('a');a.href=url;a.download='LoomTrace-'+report.scan.source+'-'+report.scan.id.replace(/[^A-Za-z0-9_-]/g,'_')+(report.scan.audit?'-reviewed':'')+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1800);
}
function printable(){
 const d=report,c=d.scan;
 $('allprint').innerHTML='<h2>LoomTrace / '+c.source+' / '+c.id+'</h2><p>'+c.spec+' · Revision '+c.revision+' · '+c.view+' · '+c.runs.length+' passes · Reference '+(d.ref?.id||'none')+' · Check '+(c.audit?c.audit.record+' ('+c.audit.pairs.length+' contacts)':'none')+'</p><p>Provisional observations only. Review every assignment independently. Unseen leads: '+(d.unused.join(', ')||'none')+'</p><table><thead><tr><th>Contact</th><th>Lead</th><th>Reference</th><th>Decision</th><th>Passes</th><th>Ω ± u / max</th></tr></thead><tbody>'+d.readings.map(r=>'<tr><td>'+r.b+'</td><td>'+(r.a||'—')+'</td><td>'+(r.ref||'—')+'</td><td>'+r.status+'</td><td>'+r.passes.map(p=>p.join('+')||'none').join(' / ')+'</td><td>'+(r.meter?r.meter.value+' ± '+r.meter.u+' / '+r.meter.max:'—')+'</td></tr>').join('')+'</tbody></table>';
}
function openFile(mode){
 fileMode=mode;
 const isRef=mode==='ref',audit=mode==='audit';
 $('openTitle').textContent=isRef?'Compare reference':'Open a scan';
 $('instructions').textContent=isRef?'Select a separate, complete LT3 capture or LT-MAP document. A mismatch blocks comparison.':'Use an LT3 file from the kit. This replaces the current view without changing the file.';
 $('confirmText').textContent='I checked the common contact labels, connector view and sample compatibility.';
 $('read').textContent='Read file';
 if(audit){
   $('openTitle').textContent='Attach a separate check';
   $('instructions').textContent='Select an LT-AUDIT record for '+report.scan.id+'. Each pair must come from a separate physical check. Conflicts hold assignments. Save a copy to keep this check.';
   $('confirmText').textContent='I checked the specimen and used an independent record. Simulated checks are for demo data only.';
   $('read').textContent='Check pairs';
 }
 $('file').value='';$('paste').value='';$('review').hidden=mode==='scan';$('checked').checked=false;$('error').textContent='';$('open').showModal();
}
$('size').onchange=$('mode').onchange=demo;
$('shuffle').onclick=()=>{seed+=271;demo();};$('reset').onclick=demo;
$('q').oninput=$('filter').onchange=()=>{$('scroll').scrollTop=0;renderTable();};
$('strip').onclick=e=>{if(e.target.dataset.index!==undefined){selected=+e.target.dataset.index;$('q').value='';$('filter').value='all';renderTable();}};
$('rows').onclick=e=>{const t=e.target.closest('tr[data-idx]');if(t){selected=+t.dataset.idx;renderTable();}};
$('csv').onclick=()=>download('csv',LT.csv(report));$('svg').onclick=()=>download('svg',diagram(report));
window.onbeforeprint=printable;$('print').onclick=()=>{printable();window.print();};
$('guide').onclick=()=>$('help').showModal();$('closeGuide').onclick=()=>$('help').close();
$('load').onclick=()=>openFile('scan');
$('auditBtn').onclick=()=>openFile('audit');
$('save').onclick=()=>download('json',JSON.stringify(report.scan,null,2)+'\n');
$('refBtn').onclick=()=>{
 if(!report.ref&&live){openFile("ref");return;}
 report=LT.report(report.scan,report.ref?null:original);render();
};
$('cancel').onclick=()=>$('open').close();$('file').onchange=()=>{$('paste').value='';};$('paste').oninput=()=>{$('file').value='';};
$('read').onclick=async()=>{
 const mode=fileMode,isRef=mode==='ref';
 $('read').disabled=true;
 try{
   const file=$('file').files[0];if(file&&file.size>4000000)throw Error('Capture exceeds 4 MB.');
   const v=JSON.parse(file?await file.text():$('paste').value);
   if(!$('open').open||mode!==fileMode)return;
   if(!v||typeof v!=='object')throw Error('Choose a valid LoomTrace JSON object.');
   if(mode!=='scan'&&!$('checked').checked)throw Error('Confirm the separate record first.');
   const next=mode==='audit'?LT.report(LT.withAudit(report.scan,v),report.ref):isRef?LT.report(report.scan,v):LT.report(v);
   report=next;live=true;selected=mode==='audit'?Math.max(0,next.readings.findIndex(r=>r.status==='Audit conflict')):0;$('open').close();render();
 }catch(e){$('error').textContent=e instanceof SyntaxError?'Choose a valid JSON file or paste the whole object.':e.message;}
 finally{$('read').disabled=false;}
};
demo();
