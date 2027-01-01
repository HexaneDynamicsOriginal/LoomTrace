"""LoomTrace LT16 0.5. Install as main.py on an original Pico H.
Only short, loose, unpowered scrap jumpers on an isolated bench.
No vehicle wiring, external voltage, installed components or other meters.
All 16 inputs are pulled up. Do not use on a device with other startup code.
USB console: HELP. Host compatibility: LT3 <decimal token>.
"""
import machine
import binascii
import os
import time

VERSION = '0.5'
RECEIPT = 'lt16-test.txt'
ALLOWED = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
HELP = """LT16 0.5 | Loose scrap jumpers only. No vehicle or other power.
ID          firmware version and board ID
READ        one observation, no file written
TEST 8      check all eight fixture leads (or TEST 16)
SCAN 8 T01  three passes after TEST, unique trial ID required
COPY        print last complete sheet again, until reset or another test
DEMO        fictional example, independent of probe and test record
CLEAR       discard fixture record and last sheet
During a test use Enter when prompted. Type STOP to abort.
After a reset, type HELP for these instructions."""

def require(ok, message):
    if not ok:
        raise ValueError(message)

def pins():
    return [machine.Pin(i, machine.Pin.IN, machine.Pin.PULL_UP) for i in range(16)]

def board():
    uid = binascii.hexlify(machine.unique_id()).decode()
    require(len(uid) == 16, 'Unexpected board ID. Use an original RP2040 Pico.')
    return uid

def sample(sense):
    # Bit i is 1 when GPi reads low. A difference marks a transition.
    always, ever = 0xffff, 0
    for _ in range(8):
        mask = 0
        for i, pin in enumerate(sense):
            if pin.value() == 0:
                mask |= 1 << i
        always &= mask
        ever |= mask
        time.sleep_ms(3)
    return always, ever

def stable(sense, n):
    a, b = sample(sense)
    c, d = sample(sense)
    require(a == b == c == d, 'Changing input. Check tip and fixture.')
    require(a >> n == 0, 'Unused channel active.')
    require(bin(a).count('1') <= 4, 'Too many responding inputs.')
    return a

def pause(prompt, word=''):
    print(prompt)
    require(input().strip().upper() == word, 'Cancelled by operator.')

def label(side, i):
    return '%s%03d' % (side, i + 1)

def names(mask):
    return '|'.join([label('A', i) for i in range(16) if mask & (1 << i)]) or '-'

def visit(sense, n, point, testing=False):
    require(stable(sense, n) == 0, 'Idle fault. Lift tip and check wiring.')
    pause('TOUCH %s | Hold tip in place and press Enter.' % point)
    hit = stable(sense, n)
    if not hit and not testing:
        pause('No response. Keep touching. Type OPEN to record no hit or STOP to abort.', 'OPEN')
        require(stable(sense, n) == 0, 'Signal changed during no-hit check.')
    pause('LIFT %s | Remove tip and press Enter.' % point)
    require(stable(sense, n) == 0, 'Release failed. Check wiring.')
    return hit

def remove_receipt():
    if RECEIPT in os.listdir('.'):
        os.remove(RECEIPT)

def fixture_key(uid, n):
    return 'LT16-%s %s %d' % (VERSION, uid, n)

def test_fixture(sense, uid, n):
    # The receipt is single use. A failed retest must not leave an old pass.
    remove_receipt()
    pause('No sample attached. Loose labelled fixture only. Tip clear. Type READY.', 'READY')
    for j in range(n):
        i = (5*j + 3) % n  # covers both 8 and 16, in non-sequential order
        point = label('A', i)
        hit = visit(sense, n, point, True)
        require(hit == 1 << i, '%s gave %s. Check labels, shorts and contact.' % (point, names(hit)))
        print('OK', point)
    with open(RECEIPT, 'w') as f:
        f.write(fixture_key(uid, n))
    if hasattr(os, 'sync'):
        os.sync()
    print('TEST complete. Unplug USB before adding scrap jumpers. Keep labels fixed.')

def acquire(sense, uid, n, run_id, simulation=False):
    require(1 <= len(run_id) <= 32 and all(ch in ALLOWED for ch in run_id),
            'Use 1-32 letters or digits for the trial ID.')
    require(RECEIPT in os.listdir('.'), 'Run TEST with the sample detached first.')
    with open(RECEIPT) as f:
        key = f.read()
    require(key == fixture_key(uid, n), 'Wrong board, version or size. Repeat TEST.')
    pause('Unchanged fixture, isolated scrap only, no other devices, tip clear. Type READY.', 'READY')
    remove_receipt()
    if hasattr(os, 'sync'):
        os.sync()
    runs = []
    for k in range(3):
        print('PASS', k+1, 'of 3')
        row = [None] * n
        for j in range(n):
            i = j if k == 0 else n-1-j if k == 1 else (3*j+1) % n
            point = label('B', i)
            row[i] = visit(sense, n, point)
            print('RECORDED', point, names(row[i]))
        runs.append(row)
    return worksheet(runs, run_id, simulation)

def worksheet(runs, run_id, demo):
    n = len(runs[0])
    rows = ['LT-SHEET,1',
            'scan,%s,%s,JUMPERS-%d,A,mating,clear' % ('demo' if demo else 'import', run_id, n),
            'leads,' + '|'.join([label('A', i) for i in range(n)]),
            'contacts,' + '|'.join([label('B', i) for i in range(n)]),
            'contact,pass1,pass2,pass3']
    for i in range(n):
        rows.append(label('B', i) + ',' + ','.join([names(r[i]) for r in runs]))
    rows.append('END')
    return '\n'.join(rows)

def demo_sheet():
    run = [128,64,0,32,1,4,8,2]
    second = run[:]
    second[3] = 0
    return worksheet([run, second, run], 'DemoLT16', True)

def run(simulation=False):
    sense, uid = pins(), board()
    last = None
    while True:
        try:
            words = input().strip().split()
            if not words:
                continue
            op = words[0].upper()
            if op == 'LT3':
                # Preserve the acquisition host's single-line protocol. No banner.
                if len(words) == 2 and words[1].isdigit() and len(words[1]) <= 24:
                    a, b = sample(sense)
                    print('LT3 %s %s %04x %04x' % (words[1], uid, a, b))
            elif op == 'HELP':
                print(HELP)
            elif op == 'ID':
                print('LT16', VERSION, uid)
            elif op == 'READ':
                print('HITS', names(stable(sense, 16)))
            elif op == 'DEMO':
                print(demo_sheet())
            elif op == 'COPY':
                require(last is not None, 'No complete scan in memory.')
                print(last)
            elif op == 'CLEAR':
                last = None
                remove_receipt()
                print('Cleared.')
            elif op in ('TEST', 'SCAN'):
                last = None
                require(len(words) == (2 if op == 'TEST' else 3) and words[1] in ('8','16'),
                        'Use TEST 8 or SCAN 8 T01. Size 16 also supported.')
                n = int(words[1])
                if op == 'TEST':
                    test_fixture(sense, uid, n)
                else:
                    last = acquire(sense, uid, n, words[2], simulation)
                    print('Complete. Copy LT-SHEET through END. Keep original and board ID:', uid)
                    print(last)
            else:
                print('Unknown command. Type HELP.')
        except EOFError:
            time.sleep_ms(100)
        except (ValueError, OSError) as error:
            print('STOP', error)
        except KeyboardInterrupt:
            # Allow Thonny or mpremote to interrupt main.py for maintenance.
            raise

if __name__ == '__main__':
    run()
