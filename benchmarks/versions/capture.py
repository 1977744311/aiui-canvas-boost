#!/usr/bin/env python3
"""Measure the foreground Boost Lab. First open the page and verify its installed build."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from frame_timeline import record, window

HOST = 'com.rokid.os.sprite.assistserver'
SCENES = ['input', 'dial', 'lines', 'early', 'mixed', 'rings']
EVENT = re.compile(r'^\s*(\d+)\.(\d+)\s+(\d+)\s+.*?\bBV_(\w+) (.*)$')


def parse(line, pid):
    m = EVENT.match(line.strip())
    if not m or int(m[3]) != pid:
        return None
    return int(m[1])*10**9 + int((m[2]+'000000000')[:9]), m[4], m[5].strip()


def measurements(events, trace):
    order = events[0][2]
    if order not in ('ABBA','BAAB') or events[0][1] != 'BEGIN' or events[-1][1:] != ('DONE',order):
        raise ValueError('Incomplete version run')
    scenes = SCENES if order == 'ABBA' else SCENES[::-1]
    plan = [(s,a) for s in scenes for a in order]
    if len(events) != len(plan)*2+2:
        raise ValueError('Missing or extra markers')
    rows = []
    for i,(scene,arm) in enumerate(plan):
        start,tag,text = events[2*i+1]
        stop,end,summary = events[2*i+2]
        if tag != 'START' or text != f'{i} {scene} {arm}' or end != 'END' or not 5.95e9 <= stop-start <= 6.8e9:
            raise ValueError(f'Unexpected stage {i}')
        data = json.loads(summary)
        version = '0.1.0' if arm == 'A' else {'input':'0.2.0','dial':'0.3.0'}.get(scene,'0.4.0')
        if data.get('stress') and arm == 'B': version = '0.4.0'
        if (data['i'],data['name'],data['arm'],data['version']) != (i,scene,arm,version):
            raise ValueError('Unexpected version or order')
        if data['mode'] != 'buffered' or data['scheduler'] != 'raf' or data['fallback']:
            raise ValueError(f'Invalid path at stage {i}')
        if not 1000000 <= data['first'] <= 1500000 or not 4500000 <= data['last'] < 5000000 or data['n'] < 3:
            raise ValueError('Invalid submit window')
        if scene == 'input' and data['inputs'] < 20:
            raise ValueError('Missing input pulses')
        if arm == 'B':
            if scene in ('dial','mixed') and (not data['layer']['hits'] or data['layer']['bypasses']):
                raise ValueError('Layer bypass')
            if scene in ('early','mixed') and not data['early']:
                raise ValueError('Checkpoint inactive')
            if scene in ('lines','mixed') and (not data['batch']['fast'] or data['batch']['plain']):
                raise ValueError('Compiler inactive')
        gaps = window(trace, start+10**9, start+5*10**9)
        rows.append(dict(stress=bool(data.get('stress')),run=order,scene=scene,arm=arm,version=version,appFrames=data['n']-1,
                         appNs=(data['last']-data['first'])*1000,gapsNs=gaps,
                         **{key:data[key] for key in ('inputs','early','updates','batch','layer') if key in data}))
    return rows


def capture(serial, debug=None):
    adb=['adb','-s',serial]
    def run(*args):
        return subprocess.check_output(adb+list(args),timeout=12,text=True,errors='replace').strip()
    def focus():
        return run('shell','dumpsys window | grep mCurrentFocus | head -1')
    def process():
        return int(run('shell','pidof',HOST))
    pid=process()
    foreground=focus()
    if HOST not in foreground or run('shell','pidof screenrecord || true'):
        raise ValueError('Need idle Boost Lab with no recording')
    log=['logcat','-v','monotonic']
    def markers():
        raw=run(*log,'-d','-t','4500','-s','Ink:I')
        return [v for line in raw.splitlines() if (v:=parse(line,pid))]
    history=markers()
    if not history or history[-1][1]!='READY':
        raise ValueError('Open Boost Lab and wait for BV_READY')
    events=[]
    def watch():
        for line in stream.stdout:
            event=parse(line,pid)
            if not event: continue
            if event[1]=='BEGIN': events.clear()
            if events or event[1]=='BEGIN':
                events.append(event)
                if debug:
                    with debug.open('a') as f: f.write(json.dumps(event)+'\n')
                if event[1]=='START': print(event[2],flush=True)
                if event[1] in ('ABORT','DONE'): break
    stream=subprocess.Popen(adb+log+['-T','1','-s','Ink:I'],stdout=subprocess.PIPE,text=True,errors='replace')
    try:
        thread=threading.Thread(target=watch,daemon=True)
        thread.start()
        time.sleep(.6)
        if foreground != focus(): raise ValueError('Foreground changed')
        run('shell','input','keyevent','66')
        for _ in range(35):
            if events: break
            time.sleep(.05)
        if not events: raise ValueError('Missing BV_BEGIN')
        print('Recording',events[0][2],flush=True)
        trace=record(adb,pid,160)
        thread.join(timeout=3)
        if process()!=pid or foreground!=focus():
            raise ValueError('Host changed')
        again=markers()
        last=[r for r in again if r[1]=='DONE']
        if not last or last[-1][2]!=events[0][2] or abs(last[-1][0]-events[-1][0])>10000000:
            raise ValueError('Log clock changed or run interrupted')
        return measurements(events,trace)
    finally:
        stream.terminate()
        stream.wait(timeout=5)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serial',required=True)
    parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--markers',type=Path,help='Optional local log of stage markers')
    args=parser.parse_args()
    if args.out.exists(): parser.error('Choose a new output')
    result=capture(args.serial,args.markers)
    with args.out.open('x') as f: json.dump(result,f,separators=(',',':')); f.write('\n')
    print('Verified',len(result),'stages')
