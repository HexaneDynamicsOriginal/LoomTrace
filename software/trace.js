/* LoomTrace 0.5 | Pure LT3 measurement analysis. No pinout database. */
'use strict';
const LT = (() => {
  const check = (v,t) => { if(!v) throw Error(t); };
  const valid = s => typeof s==='string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,39}$/.test(s);
  const uniq = a => Array.from(new Set(a)).sort();
  const same = (a,b) => a.length===b.length && a.every((v,i)=>b[i]===v);
  const signature = a => uniq(a).join('|');
  const fields = ['id','spec','revision','view'];
  function names(a,max=512){
    check(Array.isArray(a)&&a.length>0&&a.length<=max&&a.every(valid)&&uniq(a).length===a.length,'Use unique IDs (1–40 characters) and at most '+max+' items.');
  }
  function validate(c) {
    check(c && c.format==='LT3' && ['demo','bench','import'].includes(c.source),'Expected LT3 capture (demo, bench or import).');
    for(const f of fields) check(valid(c[f]),'Missing or invalid '+f);
    check(['mating','wire'].includes(c.view),'Identify the view as mating or wire.');
    names(c.leads);names(c.contacts,1024);
    check(typeof c.idleClear==='boolean','Idle check required.');
    check(Array.isArray(c.runs)&&c.runs.length>=2 && c.runs.length<=32,'Need 2–32 complete passes.');
    const allowed=new Set(c.leads);
    for (const pass of c.runs){
      check(Array.isArray(pass)&&pass.length===c.contacts.length,'Each pass must cover every planned contact.');
      for(const row of pass) check(Array.isArray(row)&&row.every(x=>allowed.has(x))&&uniq(row).length===row.length,'Unknown or duplicate lead in a reading.');
    }
    if(c.source==='bench'){
      check(c.leads.length<=256 && Array.isArray(c.boards) && c.boards.length===Math.ceil(c.leads.length/16),'Bench board manifest mismatch.');
      names(c.boards,16);
      check(c.fixtureChecked===true,'Complete fixture challenge required for bench captures.');
    }
    if(c.audit!==undefined){
      check(c.audit && valid(c.audit.record) && c.audit.record!==c.id && Array.isArray(c.audit.pairs) && c.audit.pairs.length>0,'Supply a distinct audit record ID and pairs.');
      const seen=new Set();
      for(const pair of c.audit.pairs) {
        check(Array.isArray(pair)&&pair.length===2&&c.contacts.includes(pair[0])&&allowed.has(pair[1])&&!seen.has(pair[0]),'Audit pair invalid or repeated.');
        seen.add(pair[0]);
      }
    }
    if(c.ohms!==undefined){
      check(Array.isArray(c.ohms)&&c.ohms.length<=c.contacts.length,'Invalid resistance records.');
      const seen=new Set();
      for(const x of c.ohms){
        check(x && c.contacts.includes(x.contact)&&allowed.has(x.lead)&&!seen.has(x.contact),'Resistance row has missing, unknown or duplicate contact.');
        seen.add(x.contact);
        check(valid(x.instrument)&&valid(x.rule)&&['2W','4W'].includes(x.method),'Supply instrument, rule and method (2W/4W).');
        check([x.value,x.u,x.max].every(v=>Number.isFinite(v)&&v>=0&&v<=1e9)&&x.max>0&&x.u>0,'Resistance, uncertainty or limit invalid.');
      }
    }
    return true;
  }
  function assess(c) {
    validate(c);
    const readings=c.contacts.map((b,i)=>{
      const passes=c.runs.map(p=>uniq(p[i]));
      const hits=uniq(passes.flat());
      return {b,hits,passes,stable:passes.every(p=>same(p,passes[0]))};
    });
    // Connected components of the union. A single suspect observation holds its
    // entire observed component, including apparently good rows sharing a lead.
    const byLead=new Map(c.leads.map(a=>[a,[]]));
    for(const r of readings)for(const a of r.hits)byLead.get(a).push(r);
    const seen=new Set(), nets=[];
    const meters=new Map((c.ohms||[]).map(x=>[x.contact,x]));
    for(const first of readings){
      if(seen.has(first))continue;
      const group=new Set([first]), aa=new Set();
      for(const r of group){
        seen.add(r);
        for(const a of r.hits)if(!aa.has(a)){
          aa.add(a);
          for(const t of byLead.get(a))group.add(t);
        }
      }
      const leads=uniq([...aa]), members=[...group], contacts=uniq(members.map(r=>r.b));
      let reason='';
      if(!c.idleClear) reason='Idle fault';
      else if(members.some(r=>!r.stable))reason='Changed';
      else if(!aa.size)reason='No path';
      else if(members.some(r=>!same(leads,r.hits)))reason='Inconsistent';
      else if(aa.size>1)reason='Shared leads';
      for(const r of members){
        r.meter=meters.get(r.b);
        const m=r.meter;
        if(m) {
          r.quality=(!r.stable||r.hits.length!==1||r.hits[0]!==m.lead)?'Meter mismatch':
            m.value-m.u>m.max?'Over limit':m.value+m.u>m.max?'Borderline':'Within limit';
          if(r.quality!=='Within limit'&&!reason) reason=r.quality;
        }
      }
      const net={leads,contacts,reason};
      nets.push(net);
      for(const r of members){r.net=net;r.reason=reason;r.a=reason?null:leads[0];}
    }
    // A meter row naming a different physical lead also casts doubt on the
    // other group currently using that lead. Never silently reuse the label.
    for(const r of readings)if(r.quality==='Meter mismatch'){
      for(const peer of byLead.get(r.meter.lead))if(!peer.net.reason)peer.net.reason='Meter mismatch';
    }
    for(const r of readings)if(r.net.reason){r.reason=r.net.reason;r.a=null;}
    // Disagreement invalidates both the observed group and the group owning
    // the claimed lead. Independent observations cannot override a prior hold.
    if(c.audit){
      const inspected=new Map(c.audit.pairs),affected=new Set();
      for(const r of readings)if(inspected.has(r.b)){
        r.audit=inspected.get(r.b);
        if(!r.stable||r.hits.length!==1||r.hits[0]!==r.audit){
          affected.add(r.net);
          for(const peer of byLead.get(r.audit))affected.add(peer.net);
        }
      }
      for(const n of affected)if(!n.reason)n.reason='Audit conflict';
      for(const r of readings)if(affected.has(r.net)){r.reason=r.net.reason;r.a=null;}
    }
    return {readings,nets,unused:c.leads.filter(a=>!byLead.get(a).length)};
  }
  function withAudit(c,a){
    validate(c);
    check(!c.audit,'This scan already has a check. Reopen the original to start a different review.');
    check(a && a.format==='LT-AUDIT' && a.source===(c.source==='demo'?'demo':'independent'),'Choose an LT-AUDIT record of the correct source type.');
    for(const k of fields)check(a[k]===c[k],'Check record '+k+' differs from this scan.');
    const result={...c,audit:{record:a.record,pairs:a.pairs}};
    validate(result);
    return result;
  }
  function documented(ref){
    check(['demo','document'].includes(ref.source)&&valid(ref.document)&&valid(ref.checkedBy),'Reference needs a document ID and reviewer ID.');
    for(const key of fields)check(valid(ref[key]),'Missing reference '+key);
    names(ref.contacts,1024);names(ref.leads);
    check(Array.isArray(ref.terminals)&&ref.terminals.length===ref.contacts.length&&signature(ref.leads)===signature(ref.terminals)&&ref.terminals.every(t=>ref.leads.includes(t)),'Each documented contact needs exactly one listed terminal. Include every listed terminal.');
    const groups=new Map(ref.leads.map(a=>[a,{leads:[a],contacts:[],reason:''}]));
    const readings=ref.contacts.map((b,i)=>{
      const a=ref.terminals[i],net=groups.get(a); net.contacts.push(b);return {a,b,net};
    });
    for(const g of groups.values())g.contacts.sort();
    return {readings,nets:[...groups.values()],unused:[]};
  }
  // A reference must account for the entire planned sample. Inventory
  // diagnostics never grant permission to compare a subset implicitly.
  function inspectReference(c,ref){
    validate(c);
    check(ref&&typeof ref==='object','Choose a measured reference or a reviewed document.');
    const other=ref.format==='LT-MAP'?documented(ref):assess(ref);
    const issues=[];
    const add=(issue,items,action)=>issues.push({issue,items,action});
    if(c.id===ref.id)add('Same specimen',[c.id],'Supply a separately identified reference.');
    if((c.source==='demo')!==(ref.source==='demo'))add('Source differs',[c.source,ref.source],'Do not mix simulated and measured records.');
    for(const k of ['spec','revision','view']){
      if(c[k]!==ref[k])add('Reference '+k+' differs',[c[k],ref[k]],'Confirm the actual design, revision and connector view.');
    }
    const wanted=new Set(c.contacts),actual=new Set(ref.contacts);
    const missing=c.contacts.filter(b=>!actual.has(b)),extra=ref.contacts.filter(b=>!wanted.has(b));
    if(missing.length)add('Missing contacts',missing,'Check the contact plan and acquire missing reference data.');
    if(extra.length)add('Extra contacts',extra,'Confirm the scope. Do not trim the record to force a match.');
    if(c.leads.length!==ref.leads.length)add('Lead count differs',[c.leads.length,ref.leads.length],'Check both inventories.');
    if(ref.idleClear===false)add('Idle fault',['ALL'],'Reject this reference and investigate active inputs at rest.');
    else{
      for(const n of other.nets)if(n.reason)add(n.reason,n.contacts,advice[n.reason]||'Repeat this group on the reference.');
      if(other.unused.length)add('Unseen reference leads',other.unused,'Check the reference fixture and every planned lead.');
    }
    return {ok:!issues.length,issues,other};
  }
  function report(c,ref=null){
    const data=assess(c);
    let other=null;
    if(ref!==null){
      const f=inspectReference(c,ref);
      if(!f.ok){
        const error=new Error(f.issues.map(t=>t.issue+' ('+t.items.slice(0,5).join(', ')+(t.items.length>5?' …':'')+')').join(' · ')+'. Reference rejected.');
        error.issues=f.issues;
        throw error;
      }
      other=f.other;
    }
    const anchors=new Map(other?.readings.map(r=>[r.b,r])||[]);
    for(const r of data.readings){
      const q=anchors.get(r.b);
      r.ref=null;
      r.status=r.reason;
      if(!r.status && q && !same(q.net.contacts,r.net.contacts))r.status='Net differs';
      if(!r.status && !q && r.net.contacts.length>1)r.status='Branch review';
      r.held=!!r.status;
      if(r.held)r.a=null;
      else{
        r.ref=q?.a||null;
        r.status=q?'Candidate':'Observed';
      }
    }
    data.held=data.readings.filter(r=>r.held).length;
    data.count=new Set(data.readings.filter(r=>!r.held).map(r=>r.a)).size;
    data.ref=ref;data.scan=c;
    return data;
  }
  function csv(d){
    const head=['scan','source','spec','revision','view','reference','ref_source','contact','raw_hits_by_pass','decision','lead','ref_lead','net_contacts','ohms','uncertainty','max_ohms','method','instrument','rule','meter_result','ref_document','reviewer','audit_record','audit_expected_lead'];
    const quote=v=>'"'+String(v??'').split('"').join('""')+'"';
    return [head,...d.readings.map(r=>{
      const m=r.meter,c=d.scan;
      return [c.id,c.source,c.spec,c.revision,c.view,d.ref?.id,d.ref?.source,r.b,r.passes.map(p=>p.join('+')||'none').join(' / '),
        r.status,r.a,r.ref,r.net.contacts.join('+'),m?.value,m?.u,m?.max,m?.method,m?.instrument,m?.rule,r.quality,
        d.ref?.format==='LT-MAP'?d.ref.document:'',d.ref?.format==='LT-MAP'?d.ref.checkedBy:'',c.audit?.record,r.audit];
    })].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
  }
  const name=(p,i)=>p+String(i+1).padStart(3,'0');
  function randomOrder(n,seed){
    const p=Array.from({length:n},(_,i)=>i);
    for(let i=n-1;i>0;i--){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const k=Math.floor(seed/4294967296*(i+1));[p[i],p[k]]=[p[k],p[i]];
    }
    return p;
  }
  function scenario(n=86,mode='mixed',seed=742){
    check(Number.isInteger(n)&&n>=8&&n<=512,'Choose 8 to 512 leads.');
    const order=randomOrder(n,seed), ids=order.map(i=>name('A',i));
    function sample(isRef){
      const leads=Array.from({length:n},(_,i)=>name(isRef?'R':'A',i));
      const contacts=leads.map((_,i)=>name('B',i));
      const map=(isRef?leads:ids).map(t=>[t]);
      if(['mixed','branch','split'].includes(mode)){
        contacts.push(name('B',n));map.push([...map[6]]);
      }
      return {format:'LT3',source:'demo',spec:'BENCH-'+n,revision:'A',view:'mating',id:isRef?'Example-ref':'Example-'+mode+'-'+seed,leads,contacts,idleClear:true,
        runs:[0,1,2].map(()=>map.map(x=>[...x]))};
    }
    const c=sample(false),ref=sample(true);
    for(const p of c.runs){
      if(['mixed','bridge'].includes(mode))p[0]=p[1]=[ids[0],ids[1]];
      if(['mixed','open'].includes(mode))p[2]=[];
      if(mode==='split')p[n]=[];
      if(mode==='label'||mode==='audit') [p[0],p[1]]=[p[1],p[0]];
    }
    if(['mixed','flicker'].includes(mode))c.runs[1][3]=[];
    if(['mixed','resistance'].includes(mode))c.ohms=[4,5].map((i,j)=>({contact:name('B',i),lead:ids[i],method:'4W',value:[1.7,0.48][j],u:0.05,max:0.5,rule:'DEMO-ONLY',instrument:'FICTIONAL'}));
    if(mode==='audit')c.audit={record:'Separate-key',pairs:[[c.contacts[0],ids[0]]]};
    if(mode==='idle')c.idleClear=false;
    return {c,ref,truth:ids};
  }
  // Adapt original pulse data only after checking its two passes. Retain the
  // original LT13.1 payload separately. No invented repeats or reference pins.
  function legacy(scans,id,spec,revision,view,engine){
    check(Array.isArray(scans)&&scans.length>=2,'Two independent v0.2 captures required.');
    const first=scans[0];engine.validate(first);const leads=Array.from({length:first.n},(_,i)=>name('A',i));
    const runs=scans.map(c=>{
      check(first.n===c.n && first.source===c.source,'Legacy capture mismatch.');
      return engine.analyse(c).map(r=>{
        check(r.a!==null,'Legacy capture is ambiguous. Inspect it in v0.2.');
        return [leads[r.a]];
      });
    });
    const out={format:'LT3',source:first.source==='simulated'?'demo':'import',id,spec,revision,view,leads,contacts:leads.map((_,i)=>name('B',i)),idleClear:true,runs};
    validate(out);return out;
  }
  // Rechecks never contain proposed destinations. Bundle common contacts
  // so one unstable group creates one task, not a task for every member.
  const advice={
    'Audit conflict':'Recheck both labels against a separate physical record.',
    'Changed':'Inspect the fixture and repeat the whole group.',
    'Shared leads':'Check for an intended splice or an unwanted link.',
    'No path':'Check probe contact and access before assuming a break.',
    'Inconsistent':'Verify the group and collect fresh readings.',
    'Net differs':'Review the branch inventory and reference revision.',
    'Branch review':'Obtain an independent reference for the whole branch.',
    'Over limit':'Review the external meter reading and the applicable limit.',
    'Borderline':'Review the uncertainty with an appropriate meter.',
    'Meter mismatch':'Check both meter and fixture labels against the physical record.'
  };
  function queue(d){
    if(!d.scan.idleClear)return [{group:'ALL',issue:'Idle fault',action:'Reject this entire capture. Investigate idle readings before a fresh test.'}];
    const tasks=[],seen=new Set();
    for(const r of d.readings)if(r.held&&!seen.has(r.net)){
      seen.add(r.net);
      tasks.push({group:r.net.contacts.join('|'),issue:r.status,action:advice[r.status]||'Check the complete group.'});
    }
    for(const a of d.unused)tasks.push({group:a,issue:'Unseen lead',action:'Check the lead inventory and fixture. No contact observed this lead.'});
    return tasks;
  }
  function queueCSV(d){
    const c=d.scan;
    const rows=[['source','scan','spec','revision','view','reference','item','issue','recheck'],
     ...queue(d).map(t=>[c.source,c.id,c.spec,c.revision,c.view,d.ref?.id||'',t.group,t.issue,t.action])];
    return rows.map(a=>a.map(x=>'"'+x+'"').join(',')).join('\r\n')+'\r\n';
  }
  return {assess,inspectReference,report,validate,scenario,csv,randomOrder,legacy,withAudit,valid,queue,queueCSV};
})();
if(typeof module!=='undefined')module.exports=LT;
