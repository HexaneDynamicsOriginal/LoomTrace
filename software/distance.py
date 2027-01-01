"""Idealised one-path TDR interval. Input must be externally measured, round-trip
and already corrected for launch and fixture delay. No waveform acquisition."""
import argparse,math

def bounds(ns,delta,lo,hi):
    if not (all(map(math.isfinite,[ns,delta,lo,hi])) and 0<=delta<ns and 0<lo<=hi<=1):
        raise ValueError('Require time > error >= 0 and 0 < VFmin <= VFmax <= 1')
    return tuple(0.299792458*v*t/2 for t,v in [(ns-delta,lo),(ns+delta,hi)])
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['roundtrip_ns','error_ns','vf_min','vf_max']:p.add_argument(k,type=float)
    a=p.parse_args()
    print('Electrical path length %.3f to %.3f m. Assumes a single identified reflection.' % bounds(*vars(a).values()))
    print('Branches, wrong velocity or unresolved echoes invalidate that interpretation.')
