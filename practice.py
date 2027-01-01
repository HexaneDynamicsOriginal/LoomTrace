"""Run the actual LT16 console firmware against virtual pins. Python 3.10+.
No USB, external packages or hardware. Output always carries source=demo.
"""
import argparse
import builtins
import contextlib
import os
from pathlib import Path
from functools import lru_cache
import sys
import tempfile
import types
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent

@lru_cache(maxsize=1)
def _compiled_firmware():
    path=ROOT/'firmware/main.py'
    return compile(path.read_text(encoding='utf-8'),str(path),'exec')

class SessionEnd(Exception):
    pass

class Device:
    """A USB console session or power cycle on one simulated board."""
    def __init__(self, uid='0123456789abcdef'):
        self.uid = uid
        self.mask = 0
        self.reads = 0
        self.bounce = False

    def execute(self, commands, operator=None, verbose=False):
        model = self
        class Pin:
            IN, PULL_UP = 0, 1
            def __init__(self, idx, mode, pull):
                if mode != self.IN or pull != self.PULL_UP or idx not in range(16):
                    raise RuntimeError('Unexpected GPIO configuration')
                self.bit = 1 << idx
            def value(self):
                model.reads += 1
                active = model.mask
                if model.bounce and model.reads % 32 < 16:
                    active ^= 1
                return 0 if self.bit & active else 1
        m = types.ModuleType('machine')
        m.Pin = Pin
        m.unique_id = lambda: bytes.fromhex(self.uid)
        lines = []
        seq = iter(commands)
        original = builtins.print
        console = builtins.input
        def emit(*args):
            lines.append(' '.join(map(str,args)))
            if verbose:
                original(*args)
        def read():
            prompt = lines[-1] if lines else ''
            if operator and prompt.startswith(('No sample ', 'Unchanged ', 'TOUCH ', 'LIFT ', 'No response.')):
                return operator(prompt,lines,model,console)
            try:
                cmd = next(seq)
            except StopIteration:
                raise SessionEnd
            if verbose:
                original('>',cmd)
            return cmd
        # The simulation never opens the board filesystem or any serial port.
        with patch.dict(sys.modules,{'machine':m}):
            fw = {'__name__':'virtual_pico'}
            exec(_compiled_firmware(),fw)
        env = fw['run'].__globals__
        env['time'] = types.SimpleNamespace(sleep_ms=lambda n:None)
        env['input'] = read
        env['print'] = emit
        env['os'] = types.SimpleNamespace(listdir=os.listdir,remove=os.remove)
        try:
            fw['run'](simulation=True)
        except SessionEnd:
            pass
        return lines

def operator(case='mixed',interactive=False):
    def op(prompt,lines,d,console):
        response = ''
        if prompt.startswith(('Unchanged ', 'No sample ')):
            response = 'READY'
        elif prompt.startswith('TOUCH '):
            label = prompt.split()[1]
            i = int(label[1:])-1
            if label.startswith('A'):
                d.mask = 1<<i
            else:
                turn = int(next(v for v in reversed(lines) if v.startswith('PASS ')).split()[1])
                d.mask = 1 << ((7,6,4,5,0,2,3,1)[i] if i<8 else i)
                if case=='mixed' and (i==2 or (i==3 and turn==2)):
                    d.mask=0
                if case=='bridge' and i in [0,1]:
                    d.mask=192
        elif prompt.startswith('LIFT '):
            d.mask=0
        elif prompt.startswith('No response.'):
            response='OPEN'
        if interactive:
            return console('Virtual probe | '+('Type '+response if response else 'Press Enter')+': ')
        return response
    return op

@contextlib.contextmanager
def scratch():
    prev = Path.cwd()
    with tempfile.TemporaryDirectory() as directory:
        try:
            os.chdir(directory)
            yield
        finally:
            os.chdir(prev)

def exercise(case='mixed',interactive=False,verbose=False,n=8):
    op=operator(case,interactive)
    with scratch():
        log = Device().execute(['ID','TEST '+str(n)],op,verbose)
        if not log[-1].startswith('TEST complete.'):
            raise ValueError(log[-1])
        if verbose:
            print('--- Simulating USB power off, adding jumpers and reconnecting ---')
        log=Device().execute(['SCAN %d Practice01'%n],op,verbose)
        if not log or not log[-1].startswith('LT-SHEET,1\nscan,demo,'):
            raise ValueError(log[-1] if log else 'No completed scan')
        return log[-1]+'\n'

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case',choices=['clean','mixed','bridge'],default='mixed')
    parser.add_argument('--interactive',action='store_true')
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    try:
        print('SIMULATION ONLY | No hardware connected.')
        result=exercise(args.case,args.interactive,args.interactive)
        if not args.interactive:
            print(result,end='')
        if args.out:
            with args.out.open('x',encoding='utf-8',newline='') as f:
                f.write(result)
            print('Saved',args.out)
        print('Open LoomTrace-Workshop.html, choose Import sheet, then load the CSV or paste LT-SHEET through END.')
        print('Choose Load reference and select examples/reader-reference-demo.json for the fictional comparison.')
    except (OSError, ValueError, KeyboardInterrupt, EOFError) as e:
        sys.exit('Stopped. '+str(e))
