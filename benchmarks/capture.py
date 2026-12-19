#!/usr/bin/env python3
"""Passively capture one Canvas Lab run. Requires an open, idle benchmark page."""
import argparse
import json
from pathlib import Path
from queue import Queue, Empty
import re
import subprocess
from threading import Thread
import time

from frame_timeline import record, window
from layer_times import LayerTimes, WindowTimes, layer_window

HOST = 'com.rokid.os.sprite.assistserver'
SCENES = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
EVENT = re.compile(r'^\s*(\d+)\.(\d+)\s+.*?\bCB_(BEGIN|START|END|US|DONE|ABORT) (.*)$')


def parse(line):
    match = EVENT.search(line)
    if match:
        s, sub, tag, payload = match.groups()
        return int(s) * 10**9 + int((sub + '000000000')[:9]), tag, payload.strip()


def measurements(events, trace, source="timeline"):
    order = events[0][2]
    if order not in ('ABBA', 'BAAB') or events[-1][1:] != ('DONE', order):
        raise ValueError("Run incomplete")
    scenes = SCENES if order == 'ABBA' else SCENES[::-1]
    plan = [(name, 'direct' if ch == 'A' else 'buffered') for name in scenes for ch in order]
    pos, result = 1, []
    for i, (scene, mode) in enumerate(plan):
        start, tag, text = events[pos]
        if tag != 'START' or text != f'{i} {scene} {mode}':
            raise ValueError(f"Bad stage {i}")
        stop, tag, text = events[pos+1]
        if tag != 'END' or not 11.95e9 <= stop-start <= 12.6e9:
            raise ValueError(f"Unexpected duration in stage {i}")
        pos += 2
        times = []
        while events[pos][1] == 'US':
            index, offset, batch = json.loads(events[pos][2])
            if index != i or offset != len(times):
                raise ValueError("Missing submission timestamps")
            times.extend(batch)
            pos += 1
        if text != f'{i} {len(times)}' or not times:
            raise ValueError(f"Missing app samples, stage {i}: CB_END {text}, received {len(times)}")
        if abs(times[-1] * 1000 - (stop-start)) > 75_000_000:
            raise ValueError(f"Clock mismatch at stage {i}")
        if any(type(t) is not int for t in times) or any(a >= b for a, b in zip(times, times[1:])):
            raise ValueError("Non-monotonic application clock")
        inner = [t for t in times if 2_000_000 <= t < 10_000_000]
        if len(inner) < 3 or inner[0] > 2_500_000 or inner[-1] < 9_500_000:
            raise ValueError("Incomplete application window")
        reader = layer_window if source != "timeline" else window
        gaps = reader(trace, start+2_000_000_000, start+10_000_000_000)
        result.append(dict(source=source, run=f'{order}-{i+1:02}', scene=scene, mode=mode,
                           appFrames=len(inner)-1, appNs=(inner[-1]-inner[0])*1000,
                           appGapsUs=[b-a for a, b in zip(inner, inner[1:])], gapsNs=gaps))
    if pos != len(events) - 1:
        raise ValueError("Unexpected benchmark events")
    return result


def monitor(reader, queue):
    for line in reader:
        event = parse(line)
        if event:
            queue.put(event)
    queue.put(None)


def capture(serial, source):
    adb = ['adb', '-s', serial]
    def pid():
        return int(subprocess.check_output(adb+['shell', 'pidof', HOST], timeout=10))
    target = pid()
    sampler = {'layer': LayerTimes, 'swap': WindowTimes}.get(source)
    layer = sampler(adb, HOST) if sampler else None
    if layer:
        layer.sample()
    log = ['logcat', '-v', 'monotonic']
    stream = subprocess.Popen(adb + log + ['-T', '1', '-s', 'Ink:I'], stdout=subprocess.PIPE,
                              text=True, errors='replace')
    messages = Queue()
    Thread(target=monitor, args=(stream.stdout, messages), daemon=True).start()
    try:
        time.sleep(.6)
        while not messages.empty():
            messages.get_nowait()
        print('Ready. Tap once in Canvas Lab within 90 seconds.', flush=True)
        begin = messages.get(timeout=90)
        if not begin or begin[1] != 'BEGIN':
            raise ValueError("Expected CB_BEGIN, reload the idle page")
        print('Recording ' + begin[2], flush=True)
        events = [begin]
        deadline = time.monotonic() + 220
        trace = None if layer else record(adb, target, 211)
        next_poll = 0
        while events[-1][1] != 'DONE':
            if time.monotonic() > deadline:
                raise TimeoutError('Incomplete run')
            if layer and time.monotonic() >= next_poll:
                layer.sample()
                next_poll = time.monotonic() + 0.85
            try:
                event = messages.get(timeout=.4 if layer else 5)
            except Empty:
                if layer:
                    continue
                raise
            if not event or event[1] in ('ABORT', 'BEGIN'):
                raise ValueError("Interrupted run")
            events.append(event)
        if layer:
            trace = layer.finish()
        again = subprocess.check_output(adb + log + ['-d', '-s', 'Ink:I'],
                                        timeout=10, text=True, errors='replace')
        final = [v for line in again.splitlines() if (v := parse(line)) and v[1] == 'DONE']
        if (not final or final[-1][2] != events[-1][2] or
                abs(final[-1][0] - events[-1][0]) > 10_000_000 or target != pid()):
            raise ValueError("Host process or log clock changed")
        return measurements(events, trace, source)
    except Empty:
        raise TimeoutError("No matching benchmark markers")
    finally:
        stream.terminate()
        stream.wait(timeout=5)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serial', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--source', choices=['timeline', 'layer', 'swap'], default='timeline')
    args = parser.parse_args()
    if args.out.exists():
        parser.error('Choose a new output path')
    values = capture(args.serial, args.source)
    with args.out.open('x', encoding='utf-8') as dest:
        json.dump(values, dest, separators=(',', ':'))
        dest.write('\n')
    print(f'Validated {len(values)} stages')
