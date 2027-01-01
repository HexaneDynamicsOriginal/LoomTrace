"""CSV interchange for independent tester observations. No serial dependency."""
from pathlib import Path
import argparse, csv, json, math, sys
from probe import plan_ok,require,write,stamp

def readrows(path,expected):
    with path.open('r',encoding='utf-8-sig',newline='') as f:
        reader=csv.DictReader(f,strict=True)
        require(reader.fieldnames==expected.split(','),'Expected '+expected)
        for r in reader:
            require(None not in r and all(v is not None and v.strip()==v and v!='' for v in r.values()),'Missing, blank, extra or padded column')
            yield r

def convert(plan,measurements,passes,idle,meters=None):
    plan_ok(plan)
    require(2<=passes<=32,'Use 2–32 independent passes')
    contacts=plan['contacts']
    d={k:plan[k] for k in ('id','revision','spec','view','leads','contacts')}
    d.update(format='LT3',source='import',idleClear=idle,runs=[[None]*len(contacts) for _ in range(passes)],imported=stamp())
    for r in readrows(measurements,'pass,contact,hits'):
        i=int(r['pass'])-1
        j=contacts.index(r['contact'])
        require(0<=i<passes and d['runs'][i][j] is None,'Duplicate or out-of-range observation')
        hits=[] if r['hits']=='-' else r['hits'].split('|')
        require(len(hits)==len(set(hits)) and set(hits)<=set(plan['leads']),'Unknown or duplicate lead')
        d['runs'][i][j]=hits
    require(all(None not in r for r in d['runs']),'Missing observation. Only an explicit dash means tested and no path.')
    if meters:
        d['ohms']=[]
        seen=set()
        for r in readrows(meters,'contact,lead,value,u,max,method,instrument,rule'):
            require(r['contact'] in contacts and r['contact'] not in seen and r['lead'] in plan['leads'],'Bad meter pair')
            seen.add(r['contact'])
            for k in ('value','u','max'):
                r[k]=float(r[k])
                require(math.isfinite(r[k]) and 0<=r[k]<=1e9,'Invalid number')
            require(r['method'] in ('2W','4W') and r['max']>0 and r['u']>0,'Bad method or uncertainty')
            d['ohms'].append(r)
    return d

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    for k in ('plan','observations','output'):ap.add_argument(k,type=Path)
    ap.add_argument('--passes',required=True,type=int)
    ap.add_argument('--idle',choices=['clear','fault'],required=True)
    ap.add_argument('--meters',type=Path)
    ap.add_argument('--demo',action='store_true',help='Keep simulated input separate from measurements')
    a=ap.parse_args()
    try:
        p=json.loads(a.plan.read_text())
        d=convert(p,a.observations,a.passes,a.idle=='clear',a.meters)
        if a.demo:d['source']='demo'
        write(a.output,d)
    except (OSError,ValueError,KeyError,csv.Error) as e:sys.exit(str(e))
