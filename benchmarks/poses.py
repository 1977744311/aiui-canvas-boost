#!/usr/bin/env python3
"""Check the fixed-pose page over ADB. Only digests leave memory."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
import time

from capture import HOST, SCENES

TIMES = ('0', '0.37', '1', '2.8', '4.25', '6', '8.3', '10.5')


def expected(index):
    mode = 'direct' if index % 2 == 0 else 'buffered'
    return f'{index} {SCENES[index // 16]} {mode} {TIMES[index // 2 % 8]}'


def digest(png):
    if (len(png) < 1024 or not png.startswith(b'\x89PNG\r\n\x1a\n')
            or png[-8:-4] != b'IEND' or png[12:16] != b'IHDR'):
        raise ValueError('Missing or truncated PNG')
    width, height = struct.unpack('>II', png[16:24])
    if width < 480 or height < 352:
        raise ValueError('Unexpected screenshot size')
    return hashlib.sha256(png).hexdigest()


def collect(serial):
    adb = ['adb', '-s', serial]

    def read(*args):
        return subprocess.check_output(adb + list(args), timeout=10, text=True, errors='replace').strip()

    def window():
        return read('shell', 'dumpsys window | grep mCurrentFocus | head -1')

    current = window()
    if HOST not in current:
        raise ValueError('Open Canvas Pixels in the foreground first')
    pid = int(read('shell', 'pidof', HOST))

    def marker():
        raw = read('logcat', '-d', '-v', 'monotonic', '-t', '3000', '-s', 'Ink:I')
        entries = re.findall(r'^\s*[\d.]+\s+' + str(pid) + r'\s+.*?CB_STILL ([^\r\n]+)', raw, re.M)
        return entries[-1].strip() if entries else None

    def require_focus():
        if window() != current:
            raise ValueError('Foreground changed, no further keys will be sent')

    if marker() != expected(0):
        raise ValueError('Reload the poses page and wait for the very first pose')

    digests = []
    for index in range(64):
        if index:
            require_focus()
            read('shell', 'input', 'keyevent', '66')
        deadline = time.monotonic() + 6
        while True:
            time.sleep(.25)
            if marker() == expected(index):
                break
            if time.monotonic() >= deadline:
                raise ValueError(f'No expected foreground marker for pose {index}')
        # A brief system back hint can cover the bottom of the first PNG.
        # Wait only after confirming the first pose and recheck the window.
        time.sleep(6.2 if index == 0 else .2)
        require_focus()
        png = subprocess.check_output(adb + ['exec-out', 'screencap', '-p'], timeout=10)
        digests.append(digest(png))
        if index % 16 == 15:
            print(f'{index//2+1}/32 pairs')
    if len(set(digests[::2])) != 32 or len(set(digests[1::2])) != 32:
        raise ValueError('Repeated screenshots, check screen lock and page state')
    return [dict(scene=SCENES[i//16], seconds=json.loads(TIMES[i//2 % 8]),
                 direct=digests[i], buffered=digests[i+1]) for i in range(0, 64, 2)]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serial', required=True)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--advance', required=True, action='store_true',
                        help='Send 63 Enter key events while the poses page is in front')
    args = parser.parse_args()
    if args.out.exists():
        parser.error('Choose a fresh output path')
    values = collect(args.serial)
    with args.out.open('x', encoding='utf-8') as f:
        json.dump(values, f, indent=2)
        f.write('\n')
    matches = sum(p['direct'] == p['buffered'] for p in values)
    print(f'{matches}/32 identical PNG pairs')
    if matches != 32:
        raise SystemExit(1)
