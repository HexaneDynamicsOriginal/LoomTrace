"""LT16 rev A. MicroPython on Pico H (RP2040), USB console.
Passive scrap jumpers only. No vehicle, loom, powered circuit or electronics.
No GPIO is ever set to output. Logical 1 means the corresponding GP reads low.
"""
import machine, binascii, time

def run():
    uid = binascii.hexlify(machine.unique_id()).decode()
    sense = [machine.Pin(i, machine.Pin.IN, machine.Pin.PULL_UP) for i in range(16)]
    while True:
        try:
            q = input().strip().split()
        except EOFError:
            time.sleep_ms(50)
            continue
        if len(q)!=2 or q[0]!='LT3' or not q[1].isdigit() or len(q[1])>24:
            continue
        always, ever = 65535, 0
        for _ in range(8):
            mask = 0
            for i,p in enumerate(sense):
                if p.value()==0:
                    mask |= 1 << i
            always &= mask
            ever |= mask
            time.sleep_ms(3)
        print('LT3 %s %s %04x %04x' % (q[1],uid,always,ever))

if __name__ == '__main__':
    run()
