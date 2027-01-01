"""Run real firmware logic on controlled digital inputs. No hardware claims."""
import sys, json, subprocess, random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT),str(ROOT/'software')]
from practice import Device, exercise, scratch, operator
import probe

def stop(log,part):
    assert any(s.startswith('STOP') and part in s for s in log),log[-3:]
    assert not any(s.startswith('LT-SHEET') for s in log)

class Port:
    """Route probe.frame() through main.py, including optional console echo."""
    def __init__(self, uid, echo):
        self.d=Device('%016x'%uid)
        self.echo=echo
        self.queue=[]
    def write(self,data):
        req=data.decode().strip()
        self.queue=([req] if self.echo else [])+self.d.execute([req])
    def readline(self,n):
        return (self.queue.pop(0)+'\r\n').encode()[:n]

with scratch():
    test=['TEST 8']
    scan=['SCAN 8 Run23']
    d=Device()
    op=operator()
    assert d.execute(['ID','READ'])==['LT16 0.5 0123456789abcdef','HITS -']
    stop(d.execute(scan,op),'Run TEST')
    stop(d.execute(['TEST 0']),'TEST 8')
    stop(d.execute(['SCAN 8 =formula']),'letters')
    d.mask=1
    stop(d.execute(test,op),'Idle fault')
    d.mask=0
    d.bounce=True
    stop(d.execute(test,op),'Changing')
    d.bounce=False
    assert d.execute(test,op)[-1].startswith('TEST complete.')
    stop(Device('0000000000000002').execute(scan,op),'Wrong board')
    stop(d.execute(['SCAN 16 Try1'],op),'Wrong board')
    good=d.execute(scan+['COPY'],op)
    assert good[-1]==good[-2] and 'scan,demo,Run23,' in good[-1]
    stop(d.execute(scan,op),'Run TEST')
    stop(d.execute(['COPY']),'No complete')
    assert d.execute(['DEMO'])[-1].startswith('LT-SHEET,1\nscan,demo,')
    for issue in ['unused','multiple','changed','stuck','label','cancel','missing']:
        d=Device()
        d.execute(test,op)
        def fail(prompt,lines,dev,console):
            x=op(prompt,lines,dev,console)
            if prompt.startswith('TOUCH '):
                if issue=='unused':dev.mask=1<<15
                if issue=='multiple':dev.mask=31
                if issue=='changed':dev.bounce=True
                if issue=='label':dev.mask=4
                if issue=='cancel':return 'STOP'
                if issue=='missing':dev.mask=0
            if prompt.startswith('No response.'):return ''
            if issue=='stuck' and prompt.startswith('LIFT '):dev.mask=1
            return x
        cmd=test if issue=='label' else scan
        log=d.execute(cmd+['COPY'],fail)
        stop(log,dict(unused='Unused',multiple='Too many',changed='Changing',stuck='Release failed',label='A004 gave',cancel='Cancelled',missing='Cancelled')[issue])
        stop(Device().execute(scan,op),'Run TEST')
    d=Device()
    d.execute(test,op)
    d.execute(['CLEAR'])
    stop(d.execute(scan,op),'Run TEST')
    print('Console firmware: test receipt across restart, size, board identity, one-use, replay, idle, release, bouncing input, channel limits, swapped label, no-hit confirmation and abort passed.')
    p=Port(1,True)
    for m in [0,65535]+[1<<i for i in range(16)]:
        p.d.mask=m
        assert probe.frame(p)==('0000000000000001',m)
    p.d.bounce=True
    try:probe.frame(p)
    except ValueError as exc:assert 'changed' in str(exc)
    else:raise AssertionError('Transitional bit accepted')
    for n in [8,16,86]:
        ports=[Port(i+1,i%2==0) for i in range((n+15)//16)]
        rack=probe.Rack(ports,n)
        plan=json.loads((ROOT/('examples/plan-%d.json'%n)).read_text())
        perm=list(range(n))
        random.Random(n+101).shuffle(perm)
        def challenge(act,label):
            for p in ports:p.d.mask=0
            if act=='touch':
                j=int(label[1:])-1
                if label[0]=='B':j=perm[j]
                ports[j//16].d.mask=1<<(j%16)
        q=probe.qualify(plan,rack,challenge)
        cap=probe.collect(plan,rack,challenge,q,mock=True)
        assert cap['runs']==[[[plan['leads'][i]] for i in perm]]*3
        assert cap['source']=='demo' and len(cap['events'])==n*3
        print('Direct host to firmware LT3 frame round trip with simulated pins: %d leads, %d readers, 3 passes passed.'%(n,len(ports)))

mixed=exercise()
assert mixed==(ROOT/'examples/reader-demo.csv').read_text()
cases=[exercise(mode,n=n) for n in [8,16] for mode in ['clean','bridge','mixed']]
js="""
const fs=require('fs'),S=require('./software/sheet.js'),L=require('./software/trace.js'),a=require('node:assert/strict');
const csv=JSON.parse(fs.readFileSync(0,'utf8'));
for(let i=0;i<csv.length;i++){
 const d=S.parse(csv[i]);
 a.equal(d.scan.source,'demo');a.equal(d.held,[0,2,2][i%3]);
 a.equal(d.count,(i<3?8:16)-d.held);
 if(i%3===1)a.equal(d.readings[0].status,'Shared leads');
 if(i%3===2){a.equal(d.readings[2].status,'No path');a.equal(d.readings[3].status,'Changed');}
}
const ref=require('./examples/reader-reference-demo.json'),data=L.report(S.parse(csv[2]).scan,ref);
a.equal(data.readings[1].a,'A007');a.equal(data.readings[1].ref,'J9.02');
a.deepEqual(data.unused,['A005']);
"""
subprocess.run(['node','-e',js],cwd=ROOT,input=json.dumps(cases),text=True,check=True)
print('Virtual firmware through LT-SHEET and reference comparison: 8 and 16 leads, clean, shared and mixed paths passed. No physical test performed.')
