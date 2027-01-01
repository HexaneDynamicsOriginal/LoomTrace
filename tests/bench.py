"""Exercise USB frames, device code on fake GPIO, and host acquisition."""
import json,sys,io,time,runpy,binascii,builtins,types,contextlib,tempfile,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'software'))
import probe as p
from convert import convert
from distance import bounds

def reject(call):
    try:call()
    except ValueError:return
    raise AssertionError('Expected rejection')

class Port:
    def __init__(self,i=1):
        self.id='%016x'%i
        self.mask=0
        self.mode='ok'
    def write(self,data):
        self.token=data.split()[1].decode()
    def readline(self,n):
        v=self.mask
        req=self.token if self.mode!='stale' else '0'
        return ('LT3 %s %s %04x %04x\n'%(req,self.id,v,v+(self.mode=='bounce'))).encode()
class Pin:
    IN=0
    PULL_UP=1
    def __init__(self,i,mode,pull):
        assert mode==Pin.IN and pull==Pin.PULL_UP
        self.i=i
    def value(self):
        return int(self.i not in (0,6,15))
def fwtest():
    tmp=types.ModuleType('machine')
    tmp.Pin=Pin
    tmp.unique_id=lambda:bytes.fromhex('deafbeef12344321')
    orig=builtins.input
    sys.modules['machine']=tmp
    time.sleep_ms=lambda _:None
    cmds=iter(['bad command','LT3 19'])
    builtins.input=lambda:next(cmds)
    try:
        f=io.StringIO()
        try:
            with contextlib.redirect_stdout(f):runpy.run_path(str(ROOT/'firmware/main.py'),run_name='__main__')
        except StopIteration:pass
        assert f.getvalue()=='Unknown command. Type HELP.\nLT3 19 deafbeef12344321 8041 8041\n',f.getvalue()
    finally:
        builtins.input=orig
        del sys.modules['machine'],time.sleep_ms
fwtest()
print('MicroPython source on mock GPIO: input-only configuration and mask 0x8041 verified.')
for n in (8,16,86,256):
    plan=json.loads((ROOT/('examples/plan-%d.json'%n)).read_text())
    ports=[Port(i+1) for i in range(p.plan_ok(plan))]
    r=p.Rack(ports,n)
    def action(keys):
        def op(kind,t):
            for port in ports:port.mask=0
            if kind=='touch':
                i=keys.index(t)
                ports[i//16].mask=1<<(i%16)
        return op
    reject(lambda:p.qualify(plan,r,action(plan['leads'][::-1])))
    q=p.qualify(plan,r,action(plan['leads']))
    d=p.collect(plan,r,action(plan['contacts'][::-1]),q,3)
    assert d['runs']==[[[a] for a in plan['leads'][::-1]]]*3
    js="const L=require('./software/trace.js');const d=L.report(JSON.parse(require('fs').readFileSync(0)));console.log(d.count,d.held)"
    assert subprocess.check_output(['node','-e',js],input=json.dumps(d),text=True,cwd=ROOT).strip()==str(n)+' 0'
    reject(lambda:p.collect(plan,r,action(plan['contacts']),dict(q,boards=[])))
    print('Virtual boards: %d, channels: %d: challenge, serial framing, 3 passes and decoder agreed.'%(len(ports),n))
x=Port()
for issue in ['stale','bounce']:
    x.mode=issue
    reject(lambda:p.frame(x))
reject(lambda:p.Rack([Port(),Port()],32))
x=Port()
rack=p.Rack([x],8)
x.mask=256
reject(rack.sample)
x.mask=31
reject(rack.sample)
x.mask=1
reject(lambda:p.Rack([x],8))
x.id='ffffffffffffffff'
reject(rack.sample)
print('Stale token, unstable input, duplicate/changed ID, unused channel, idle fault and too many hits rejected.')
ex=ROOT/'examples'
d=convert(json.loads((ex/'example-plan.json').read_text()),ex/'example.csv',3,True,ex/'meter.csv')
assert d['ohms'][0]['u']==.06
with tempfile.TemporaryDirectory() as td:
    f=Path(td)/'bad.csv'
    for bad in ['1,B001,A001','1,B001,A001\n1,B001,A002','1,B001,','1,B001,BAD']:
        f.write_text('pass,contact,hits\n'+bad+'\n')
        reject(lambda:convert(d,f,3,True))
assert tuple(round(x,3) for x in bounds(10,1,.6,.7))==(.809,1.154)
reject(lambda:bounds(10,12,.6,.7))
print('CSV interchange and ideal reflection-distance interval passed. No physical timing or resistances measured.')

# Walk the actual CLI from qualification to saved events with an in-memory port.
# This checks file names, the optional per-trial ID, and refusal to overwrite.
from unittest.mock import patch
class SimPort(Port):
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def reset_input_buffer(self):pass
with tempfile.TemporaryDirectory() as td:
    tmp=Path(td)
    sp=SimPort()
    fake=types.ModuleType('serial')
    fake.Serial=lambda *args,**kwargs:sp
    def operator(prompt):
        if prompt.startswith('Hold on'):
            label=prompt.split()[2]
            bit=int(label[1:])-1
            sp.mask=1<<(bit if label[0]=='A' else 7-bit)
        else:sp.mask=0
        return ''
    def command(task,out,extra):
        argv=['probe.py',task,str(ex/'plan-8.json'),str(out),'--ports','SIM']+extra
        with patch.dict(sys.modules,{'serial':fake}),patch('sys.argv',argv),patch('time.sleep',lambda n:None),patch('builtins.input',operator),contextlib.redirect_stdout(io.StringIO()):
            p.main()
    fixture=tmp/'fixture.json'
    trial=tmp/'LT123456-01.json'
    command('qualify',fixture,[])
    extra=['--qualification',str(fixture),'--id','LT123456-01']
    command('capture',trial,extra)
    result=json.loads(trial.read_text())
    assert result['id']=='LT123456-01' and result['planId']=='Trial-8'
    assert result['runs']==json.loads((ex/'rehearsal.json').read_text())['runs']
    assert result['events']==[json.loads(x) for x in Path(str(trial)+'.events').read_text().splitlines()]
    assert len(result['events'])==24
    reject(lambda:command('capture',trial,extra))
    reject(lambda:command('capture',tmp/'new.json',['--qualification',str(fixture),'--id','invalid id']))
print('Capture CLI with simulated serial port: fixture, distinct trial ID, 24-event log and overwrite protection passed.')
