# Compare Boost versions on one device

**English** · [简体中文](README.zh-CN.md) · [Results](../../reports/versions.md) · [Workloads](workload.js) · [Order](index.ink) · [Direct versus buffered](../README.md)

A always runs v0.1.0. B selects a newer implementation per workload. Both arms use double buffering by default. Boost Lab requests no network, camera or sensor permissions.

## Build

Use Node.js 22+ and a Git checkout with tags. The generator verifies SHA-256 for selected files from three old tags. The newest modules come from the working tree. Use a fresh output directory per package.

```sh
git fetch origin --tags
npm run versions -- dist/normal --lang=en
npm run versions -- dist/stress --stress --lang=en
aix check dist/normal
aix check dist/stress
aix pack dist/normal -o dist/normal.aix
aix pack dist/stress -o dist/stress.aix
```

These commands use the current bilingual checkout. For the original release use `v0.4.0` and omit `--lang=en`. For the actual measured pages use `40e9eaa` (standard) or `397375d` (heavy). Both used the same four v0.4.0 library files. The current harness reuses two offscreen canvases at both loads and adds a thin-line guard for fixed poses.

## Device timing

Use Python 3.10+, ADB, an authorized Android 12+ device, Perfetto FrameTimeline and AIUI debugging tools. Check `adb devices -l` and set `SERIAL` locally. Use an idle pair with casting and recording disabled. Choose a separate debug application to avoid replacing other apps.

```sh
inklab-device push dist/stress.aix --serial "$SERIAL" --page pages/index/index
inklab-device agents --serial "$SERIAL"
adb -s "$SERIAL" logcat -d -t 500 -s Ink:I | grep BV_
```

Check the package digest on the installation receipt, first frame and foreground page. Wait for `BV_READY ABBA compiler`. The recorder sends one Enter event. Leave the page in front without manually starting the run. Each run takes about 160 seconds.

```sh
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ab1.json
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ba1.json
node scripts/version-report.mjs --lang=en dist/ab1.json dist/ba1.json
```

Each pair consists of ABBA and BAAB. The second run also reverses the workload order. Each run covers six workloads, four six-second segments each. For standard load, install `normal.aix` and save one pair under different filenames. The heavy report combines two complete pairs on the same device and package.

```sh
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ab2.json
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ba2.json
node scripts/version-report.mjs --lang=en dist/ab1.json dist/ba1.json dist/ab2.json dist/ba2.json
```

The [recorder](capture.py) filters by host process and checks [clocks and layers](../frame_timeline.py). If a live marker is lost, recovery requires all 50 retained markers from the same process, unique endpoints and matching live markers in order within 10 ms each. Missing segments, fallback, clock errors, hidden pages or inactive features invalidate a run. Reopen the page and repeat the complete pair.

`appFrames` counts submission intervals during the sampled window, `appNs` totals their duration and `gapsNs` stores display intervals. `inputs`, `updates`, `early`, `batch` and `layer` cover the entire segment. Use `--markers` with a new private filename to retain local logs. Share only relative timings and counts.

## Compare fixed images

Wait for `BV_READY`. The script sends Down, 23 Enter events and Up. Each workload checks 0.37 and 2.8 seconds after pausing at the fourth submission. It compares whole-screen PNG digests. Only digests are retained by default. Use `--local-screens` with a fresh private directory to inspect overlays.

```sh
python3 -B benchmarks/versions/poses.py --serial "$SERIAL" --out dist/poses.json
node scripts/version-report.mjs --poses dist/poses.json
```

If `BV_PROBE unstable` appears, both arms draw directly and skip static caches for the pose check. This validates the protection path. The timed tests still require the specified paths. After testing, identify the temporary debug app by its receipt and remove only that installation.

## InkLab

Copy the [scenario](../../tests/inklab/versions.mjs) into the generated app. Check `BV_PROBE` in each `engine.log`. The scenario checks execution order. Compare all 24 images separately in adjacent pairs.

```sh
mkdir -p dist/stress/e2e/scenarios
cp tests/inklab/versions.mjs dist/stress/e2e/scenarios/
for runtime in 0.21.1 0.22.0; do
  dir="dist/report-$runtime"
  inklab-e2e dist/stress --scenario versions --runtime "npm-ink-$runtime" --report-dir "$dir" --no-video || exit 1
  for i in $(seq 0 2 22); do
    cmp "$dir/versions/pose-$i.png" "$dir/versions/pose-$((i+1)).png" || exit 1
  done
done
```
