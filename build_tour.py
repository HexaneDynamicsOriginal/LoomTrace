from pathlib import Path
s=Path('LoomTrace-Workshop.html').read_text()
s=s.replace('<body>','<body class="touring">').replace('LoomTrace • Workshop 0.5','LoomTrace • Eight-wire walkthrough')
s=s.replace('</style>',"""
#tour{display:none}.touring #tour{display:flex;margin:20px 0 14px;padding:19px 23px;background:#fff;border:1px solid #d3dfda;border-left:5px solid #f76729;border-radius:12px;gap:16px;justify-content:space-between;align-items:center;flex-wrap:wrap}
#tour h1{font-size:clamp(22px,3vw,29px);margin:6px 0;letter-spacing:-.8px}#tour .cap{color:#0b705e}#tour p{max-width:720px;font-size:15px}#tour .copy{flex:1 1 480px}
.touring .bar .tools,.touring .intro,.touring .search,.touring #checks,.touring .summary .tools,.touring #refInfo{display:none!important}
.touring #strip,.touring #rows{pointer-events:none}.touring .log,.touring .detail{min-height:408px}
.touring .summary{padding:13px 18px}.touring .summary h3{font-size:13px}
@media(max-width:920px){.touring .panel{display:flex;flex-direction:column-reverse}.touring .detail{min-height:315px}.touring .plot svg{max-height:142px}.touring .log{min-height:380px}.touring #tour{padding:15px;margin:12px 0}.touring #tour p{font-size:14px}.touring #legend{display:none}}
</style>""")
s=s.replace('<main class="page">','''<main class="page">
<section id="tour">
<div class="copy" aria-live="polite"><span class="cap" id="position"></span><h1 id="point"></h1><p id="narration"></p></div>
<div class="tools"><button id="back">Back</button><button class="dark" id="next">Next →</button><button class="flat" id="free">Open workshop</button></div>
</section>''')
script="""
const course=[
 ['Follow one white wire','Three passes link loose wire A007 to contact B002. Without a separate reference, its original plug position is unknown.',1],
 ['Look up the same contact','A checked example diagram links B002 to J9.02. That makes A007 a candidate for J9.02. A technician still needs to verify the labels.',1],
 ['Look for a changed reading','B004 reached A006 twice and missed once. A bad probe contact could look like an intermittent wire. LoomTrace leaves the proposed pair blank.',3],
 ['Keep missing paths unresolved','B003 gave no response. A005 never appeared anywhere. That coincidence is not enough to match them. Both go on the recheck list.',2],
 ['Challenge the labels','A second record says B002 should reach A008. Our readings place A008 at B001. Both matches are now on hold until someone checks those labels.',1],
 ['Try the comparison yourself','The original example has six candidates and two held contacts. Open the workshop to explore Rechecks or Import sheet. Use only independently verified data for an actual review.',1]
];
let stage=0;
function guided(){
 const [title,body,i]=course[stage];
 const d=Sheets.parse(Sheets.template(8,true));
 report=stage===0?LT.report(d.scan):stage===4?LT.report(LT.withAudit(d.scan,Sheets.exampleCheck()),d.ref):d;
 live=true;selected=i;render();
 $('position').textContent='SIMULATED   /   EIGHT WIRES   /   '+(stage+1)+' OF '+course.length;
 $('point').textContent=title;$('narration').textContent=body;
 $('next').textContent=stage===course.length-1?'Replay':'Next →';$('back').disabled=!stage;
 $('strip').inert=$('rows').inert=true;
}
$('back').onclick=()=>{stage=Math.max(stage-1,0);guided();};
$('next').onclick=()=>{stage=(stage+1)%course.length;guided();};
$('free').onclick=()=>{
 document.body.classList.remove('touring');$('strip').inert=$('rows').inert=false;
 showSheet(Sheets.parse(Sheets.template(8,true)));
};
guided();
"""
assert s.count('demo();\n\n</script>')==1
s=s.replace('demo();\n\n</script>',script+'\n</script>')
Path('LoomTrace-Guided.html').write_text(s)
test=Path('tests/desk.cjs').read_text().split('async function upload')[0].replace("__dirname+'/../LoomTrace-Workshop.html'","__dirname+'/../LoomTrace-Guided.html'").replace("body:{append(){}}","body:{append(){},classList:{remove(){}}}")
Path('tests/tour.cjs').write_text(test+"""
for(const [i,status] of ['Observed','Candidate','Changed','No path','Audit conflict','Candidate'].entries()){
 a.equal(n(),8); a.equal(ids.status.textContent,status);a(ids.position.textContent.includes((i+1)+' OF 6'));
 ids.next.onclick();
}
a.equal(ids.status.textContent,'Observed');
ids.next.onclick();ids.back.onclick();a.equal(ids.status.textContent,'Observed');
ids.free.onclick();a.equal(ids.status.textContent,'Candidate');a(!ids.rows.inert);
ids.reset.onclick();a.equal(n(),87);console.log('Six steps, replay, back, workshop handoff and reset passed in bundled JavaScript with DOM stubs.');
""")
