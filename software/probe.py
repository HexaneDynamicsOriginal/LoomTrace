"""Manual LT16 reader. Commands do not select or drive a GPIO.
Real mode needs pySerial. The offline rehearsal uses the same capture routine.
"""
from contextlib import ExitStack
import json, argparse, re, secrets, sys, time
from pathlib import Path
from datetime import datetime, timezone

def require(ok, message):
    if not ok:
        raise ValueError(message)

def stamp():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')

def plan_ok(p):
    require(isinstance(p,dict) and p.get('view') in ('wire','mating'), 'Missing plan or contact view')
    valid=lambda s: isinstance(s,str) and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.:_-]{0,39}',s)
    for k in ['id','revision','spec']:
        require(valid(p.get(k)),'Missing or invalid '+k)
    for k,n in [('leads',256),('contacts',1024)]:
        a=p.get(k)
        require(isinstance(a,list) and 1<=len(a)<=n and all(map(valid,a)) and len(set(a))==len(a),'Check '+k)
    return (len(p['leads'])+15)//16

def frame(port):
    token=str(secrets.randbits(56))
    port.write(('LT3 '+token+'\n').encode('ascii'))
    raw=port.readline(100)
    if raw.strip()==('LT3 '+token).encode('ascii'):
        raw=port.readline(100)
    f=raw.decode('ascii').strip().split()
    require(raw.endswith(b'\n') and len(f)==5 and f[:2]==['LT3',token], 'Stale, missing or malformed board reply')
    require(re.fullmatch('[0-9a-f]{16}',f[2]) and all(re.fullmatch('[0-9a-f]{4}',s) for s in f[3:]), 'Bad board ID or mask')
    require(f[3]==f[4], 'Input changed during a frame. Release and inspect the fixture.')
    return f[2],int(f[3],16)

class Rack:
    def __init__(self,ports,n):
        self.n=n
        self.ports=ports
        require(len(ports)==(n+15)//16,'Wrong number of boards')
        first=[frame(p) for p in ports]
        self.ids=[i for i,f in first]
        require(len(set(self.ids))==len(ports),'Duplicate board ID')
        require(not any(v for i,v in first),'Unexpected active inputs at start')
    def sample(self):
        def sweep(reverse):
            mask=0
            for j in (reversed(range(len(self.ports))) if reverse else range(len(self.ports))):
                uid,bits=frame(self.ports[j])
                require(uid==self.ids[j], 'Device identity changed')
                mask |= bits << (16*j)
            require(mask>>self.n==0,'Unassigned channel active')
            require(bin(mask).count('1')<=4,'More than four inputs active. Stop and inspect.')
            return mask
        m=sweep(False)
        require(m==sweep(True),'Forward/reverse readings changed. Inspect fixture.')
        return [j for j in range(self.n) if m & (1<<j)]

def visit(rack,label,ask):
    ask('clear',label)
    require(not rack.sample(),'Input active with probe released')
    ask('touch',label)
    result=rack.sample()
    ask('release',label)
    require(not rack.sample(),'Release check failed')
    return result

def qualify(plan,rack,ask):
    # Directly challenge each labelled, otherwise floating fixture channel.
    for i in secrets.SystemRandom().sample(range(rack.n),rack.n):
        key=plan['leads'][i]
        require(visit(rack,key,ask)==[i], 'Challenge failed at '+key)
    return dict(format='LT-Q1',boards=rack.ids,leads=plan['leads'],spec=plan['spec'],revision=plan['revision'],
                view=plan['view'],when=stamp(),id=plan['id'])

def collect(plan,rack,ask,q,repeats=3,mock=False,progress=None):
    require(2<=repeats<=32,'Use 2–32 passes')
    require(q.get('format')=='LT-Q1' and q.get('boards')==rack.ids and
            all(q.get(k)==plan[k] for k in ('leads','spec','revision','view','id')),'Fixture records differ. Requalify.')
    d={k:plan[k] for k in ('id','revision','spec','view','contacts','leads')}
    d.update(format='LT3',source='demo' if mock else 'bench',fixtureChecked=True,
             checkedAt=q['when'],boards=rack.ids,idleClear=True,runs=[],events=[],started=stamp())
    for n in range(repeats):
        order=list(range(len(plan['contacts'])))
        if n%2: order.reverse()
        if n>1:secrets.SystemRandom().shuffle(order)
        rows=[None]*len(order)
        for i in order:
            label=plan['contacts'][i]
            a=visit(rack,label,ask)
            rows[i]=[plan['leads'][x] for x in a]
            d['events'].append([n+1,label,rows[i],stamp()])
            if progress:progress(d['events'][-1])
        d['runs'].append(rows)
    d['completed']=stamp()
    return d

def prompt(action,label):
    if action=='clear': print('\n'+label+'  |  Probe clear, checking idle …',flush=True)
    else: input(('Hold on '+label+' until prompted to release' if action=='touch' else 'Lift probe')+' • Enter ')

def write(path,x):
    with open(path,'x',encoding='utf8') as f:
        json.dump(x,f,indent=2)
        f.write('\n')

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('task',choices=['qualify','capture','rehearse'])
    ap.add_argument('plan',type=Path)
    ap.add_argument('output',type=Path)
    ap.add_argument('--id',dest='capture_id',help='Unique trial ID for a capture on a qualified fixture')
    ap.add_argument('--qualification',type=Path)
    ap.add_argument('--ports',nargs='+')
    ap.add_argument('--passes',type=int,default=3)
    a=ap.parse_args()
    plan=json.loads(a.plan.read_text(encoding='utf8'))
    n=plan_ok(plan)
    if a.capture_id is not None:
        require(a.task=='capture','A separate ID is for capture only')
        plan_ok(dict(plan,id=a.capture_id))
    require(not a.output.exists(),'Use a new output name')
    if a.task=='rehearse':
        require(not a.ports,'Rehearsal uses no ports')
        require(len(plan['contacts'])==len(plan['leads']),'Rehearse with an equal-size plan')
        class Model:
            ids=['demo%02d'%i for i in range(n)]
            value=[]
            def sample(self):return self.value
        rack=Model()
        rack.n=len(plan['leads'])
        def operator(keys):
            def act(action,label):
                rack.value=[keys.index(label)] if action=='touch' else []
            return act
        q=qualify(plan,rack,operator(plan['leads']))
        d=collect(plan,rack,operator(list(reversed(plan['contacts']))),q,a.passes,True)
        write(a.output,d)
        print('Rehearsal only. Reversed simulated harness saved.')
        return
    require(a.ports and len(set(a.ports))==len(a.ports)==n,'Choose exactly %d distinct Pico ports in fixture order'%n)
    if a.task=='capture':
        require(a.qualification,'Supply --qualification from the matching fixture')
        q=json.loads(a.qualification.read_text())
    import serial
    print('LT16 • isolated, loose scrap jumpers only. No vehicle, harness, external supply or load.')
    print('Device order matters. Check the Pico firmware and ports. Start with the probe lifted.')
    input('Press Enter when ready, Ctrl+C to abort. ')
    with ExitStack() as stack:
        ports=[stack.enter_context(serial.Serial(p,115200,timeout=2,write_timeout=2)) for p in a.ports]
        time.sleep(0.5)
        for p in ports:p.reset_input_buffer()
        rack=Rack(ports,len(plan['leads']))
        if a.task=='qualify':
            result=qualify(plan,rack,prompt)
        else:
            log=stack.enter_context(open(str(a.output)+'.events','x',encoding='utf8'))
            def progress(row):
                print(json.dumps(row),file=log,flush=True)
                print('Pass',row[0],row[1],'•',', '.join(row[2]) or 'NO PATH')
            result=collect(plan,rack,prompt,q,a.passes,progress=progress)
            if a.capture_id is not None:
                result['planId']=plan['id']
                result['id']=a.capture_id
        write(a.output,result)
    print('Saved',a.output)

if __name__=='__main__':
    try:main()
    except (OSError,ValueError,KeyError,ImportError,EOFError,KeyboardInterrupt) as e:
        sys.exit('Stopped. Discard partial runs. '+str(e))
