"""Sample the current AIUI layer's presentation history on Android. No resets."""
import bisect
import re
import shlex
import subprocess

PENDING = (1 << 63) - 1


def select_layer(focus, layers, package):
    # An older window from the same process can still be in the list.
    owner = re.search(r'mCurrentFocus=Window\{([0-9a-f]+) u\d+ ' + re.escape(package) + r'(?:[}/ ])', focus)
    if not owner:
        raise ValueError("Keep the AIUI benchmark in the foreground")
    prefix = owner[1] + ' ' + package
    matches = [name.strip() for name in layers.splitlines()
               if re.fullmatch(re.escape(prefix) + r'(?:#\d+)?', name.strip())]
    if len(matches) != 1:
        raise ValueError("Cannot isolate the active AIUI layer")
    return matches[0]


def parse_latency(text):
    # FrameTracker::dumpStats: desiredPresentTime, actualPresentTime, frameReadyTime.
    # Ignore the refresh-period header and invalid or pending fence timestamps.
    present = set()
    for line in text.splitlines():
        row = line.split()
        if len(row) == 3 and all(re.fullmatch(r'-?\d+', x) for x in row):
            t = int(row[1])
            if 0 < t < PENDING:
                present.add(t)
    return present


class LayerTimes:
    def __init__(self, adb, package):
        self.adb = adb
        self.package = package
        self.name = self.layer()
        self.previous = set()
        self.all = set()

    def shell(self, command):
        return subprocess.check_output(self.adb + ['shell', command], text=True, errors='replace', timeout=6)

    def layer(self):
        return select_layer(self.shell('dumpsys window | grep mCurrentFocus'),
                            self.shell('dumpsys SurfaceFlinger --list'), self.package)

    def sample(self):
        command = 'dumpsys SurfaceFlinger --latency ' + shlex.quote(self.name)
        batch = parse_latency(self.shell(command))
        if self.previous and batch and self.previous.isdisjoint(batch):
            raise ValueError("Layer history rolled over between samples")
        if batch:
            self.previous = batch
            self.all.update(batch)

    def finish(self):
        self.sample()
        if self.layer() != self.name or not self.all:
            raise ValueError("Layer changed or no presentation fences available")
        return sorted(self.all)


def layer_window(times, start, stop):
    kept = times[bisect.bisect_left(times, start):bisect.bisect_left(times, stop)]
    if len(kept) < 3 or kept[0] - start > 500_000_000 or stop - kept[-1] > 500_000_000:
        raise ValueError("No complete layer timestamps on the log clock")
    return [b - a for a, b in zip(kept, kept[1:])]
