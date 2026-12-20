#!/usr/bin/env python3
"""Compare whole-screen PNG hashes in a foreground Boost Lab, separately from timing."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import time

from capture import HOST, SCENES, parse


def collect(serial, folder=None):
    adb=['adb','-s',serial]
    def read(*args):
        return subprocess.check_output(adb+list(args),text=True,timeout=10,errors='replace').strip()
    def focus():
        return read('shell','dumpsys window | grep mCurrentFocus | head -1')
    active=focus()
    pid=int(read('shell','pidof',HOST))
    def last():
        log=read('logcat','-v','monotonic','-t','250','-d','-s','Ink:I')
        events=[v for line in log.splitlines() if (v:=parse(line,pid))]
        return events[-1][1:] if events else None
    def key(code):
        if focus()!=active or int(read('shell','pidof',HOST))!=pid:
            raise ValueError('Foreground changed')
        read('shell','input','keyevent',str(code))
    ready = last() if HOST in active else None
    if not ready or ready[0]!='READY':
        raise ValueError('Open idle Boost Lab first')
    results=[]
    for i in range(24):
        scene=SCENES[i//4]
        arm='AB'[i%2]
        t=(.37,2.8)[(i//2)%2]
        key(66 if i else 20)
        deadline=time.monotonic()+7
        marker=('STILL',f'{i} {scene} {arm} {t}')
        while last()!=marker:
            if time.monotonic()>deadline: raise TimeoutError((marker,last()))
            time.sleep(.2)
        time.sleep(.35)
        if focus()!=active or last()!=marker: raise ValueError('Pose changed')
        png=subprocess.check_output(adb+['exec-out','screencap','-p'],timeout=10)
        if not png.startswith(b'\x89PNG\r\n') or png[-8:-4]!=b'IEND' or len(png)<1024:
            raise ValueError('Invalid screenshot')
        if folder: (folder / f'pose-{i}.png').write_bytes(png)
        if arm=='A': results.append(dict(scene=scene,seconds=t))
        results[-1][arm]=sha256(png).hexdigest()
        if arm=='B': print(scene,t,results[-1]['A']==results[-1]['B'],flush=True)
    key(19)
    for arm in 'AB':
        for a,b in zip(results[::2],results[1::2]):
            if a[arm]==b[arm]: raise ValueError('No motion')
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serial',required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--local-screens',type=Path,help='Optional private review directory')
    args=parser.parse_args()
    if args.out.exists(): parser.error('Choose a new output')
    if args.local_screens: args.local_screens.mkdir()
    data=collect(args.serial,args.local_screens)
    with args.out.open('x') as f:
        json.dump(data,f,indent=2); f.write('\n')
