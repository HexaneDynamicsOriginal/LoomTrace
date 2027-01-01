"""Independent connector audit plus ideal DC sensitivity model. No DUT data."""
from pathlib import Path
import csv, xml.etree.ElementTree as ET
hw=Path(__file__).resolve().parents[1]/'hardware'
tree=ET.parse(hw/'LT16.xml')
nets={n.attrib['name']:{(x.attrib['ref'],int(x.attrib['pin'])) for x in n.findall('node')} for n in tree.findall('nets/net')}
pins=[1,2,4,5,6,7,9,10,11,12,14,15,16,17,19,20]
expected={'/TIP':{('J4',1),('R17',1)},'/GND':{('J1',j) for j in (3,8,13,18)}|{('R17',2),('J5',1),('J5',2)}}
with (hw/'channels.csv').open() as f:rows=list(csv.DictReader(f))
for i,p in enumerate(pins):
    r='R'+str(i+1)
    expected['/GP'+str(i)]={('J1',p),(r,2)}
    expected['/CH%02d'%(i+1)]={('J3',i+1),(r,1)}
    assert list(rows[i].values())==['J3','CH%02d'%(i+1),r,'GP'+str(i),str(p)]
for i in range(1,21):
    expected['unconnected-(J2-NC-Pad%d)'%i]={('J2',i)}
assert expected==nets
print('Exported KiCad netlist agrees with 16 RP2040 channels, tip, common and 20 unused right contacts.')
# N identical input branches. All ground current returns via R17.
def volts(n,rp=50000,r=1010,rtip=1010,lead=0,supply=3.3):
    return supply*(r+lead+n*rtip)/(rp+r+lead+n*rtip)
for n in [1,2,4,8,16]:
    print('Ideal 3.3 V, %2d simultaneous inputs, 50k pulls, +1%% series: %.3f V'%(n,volts(n)))
assert volts(4)<.8 and volts(16)>.8
assert volts(1,lead=1000)<.8
print('Even 1 kOhm extra series resistance can still read low. This is not a resistance meter.')
