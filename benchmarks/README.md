# Mono3D four-ring benchmark

**English** · [简体中文](README.zh-CN.md) · [Results](../reports/mono3d.md) · [InkLab](../reports/inklab.md) · [Version benchmarks](versions/README.md)

One 480 × 352 page alternates A (`doubleBuffer: false`, direct rAF) and B (`doubleBuffer: true`, flush the previous buffer and draw the next frame in a follow-up task). This compares the combined scheduling and copy costs. Animation advances by elapsed seconds without an extra frame cap.

| ID | Work per frame |
| --- | --- |
| `lines96` | Four rings, 24 segments each, native Canvas strokes |
| `lines384` | Same trajectory, 96 segments per ring |
| `mesh1536` | Wasm, 1,536 triangles at 1× sampling, RGBA copy to ImageData |
| `mesh6144` | 6,144 triangles through the same pixel path |

The [upstream files](mono3d) come from [AIUI Mono3D at a95d2ad](https://github.com/EasonZhu1997/AIUI-Mono3D/tree/a95d2ad5d56d5a3ceb6889b009bc357aca6fb715). Two examples, three library files, Wasm and the [MIT license](mono3d/LICENSE) remain byte-identical. Check the [hash manifest](mono3d.sha256) offline. This repository supplies scheduling and measurements independently of the original 30 Hz demo.

## Run a pair

Use Node.js 22+ and an unused output directory. The optional `--lang=en` flag localizes project labels at generation time. Omit it to preserve the original Chinese templates.

```sh
npm run bench -- dist/bench --lang=en
aix check dist/bench
aix pack dist/bench -o dist/bench.aix
```

1. Open `dist/bench` in your AIUI debugging environment. Confirm Canvas Lab and ABBA. Swipe or press an arrow key while idle to change order.
2. For display timing, start the recorder **before** tapping or pressing Enter. One run lasts about 3 minutes 20 seconds. Keep the app in the foreground with casting, recording and other samplers off.
3. Each workload runs four 12-second segments in ABBA order. Wait for capture to finish. Start the second recording, then tap again to run BAAB with reversed workload order. The on-page counter measures submissions.

Set `SERIAL` locally to the ADB ID of an authorized, idle device. Use Python 3.10+, ADB and Android 12+ with Perfetto FrameTimeline.

```sh
python3 benchmarks/capture.py --serial "$SERIAL" --out dist/abba.json
python3 benchmarks/capture.py --serial "$SERIAL" --out dist/baab.json
```

The recorder reads markers and timing for `com.rokid.os.sprite.assistserver`. Install and start the app separately. Traces stay in memory. Output contains workload labels and relative intervals. Incomplete stages, clock drift, process changes, hidden pages or fallback invalidate the run.

### Clocks and sources

- The default `timeline` source uses actual display frame completions for the main buffer layer. Deduplicate display tokens and exclude discarded buffers. [Perfetto clock IDs](https://perfetto.dev/docs/reference/trace-packet-proto) 3 and 6 identify MONOTONIC and BOOTTIME. Paired snapshots in the trace supply the median offset to subtract from BOOTTIME before matching logs. Missing pairs, spread over 1 ms, mixed clocks or ambiguous layers invalidate the trace.
- When FrameTimeline has no usable records, use `--source layer` for both runs. This polls one foreground SurfaceFlinger layer using `--latency`. It reads actual presentation from the [second column](https://android.googlesource.com/platform/frameworks/native/%2B/master/services/surfaceflinger/FrameTracker.cpp), drops zero and unfinished values and deduplicates timestamps. A changed window or missing overlap in the ring buffer invalidates the capture. Polling may affect timing.
- If neither source works, `--source swap` on both runs measures window swaps from gfxinfo framestats. Consecutive histories must overlap. Keep swaps separate from display FPS. The comparison tool rejects mixed sources.

## Read the data

The page logs submission timestamps between stages in batches of up to 144, spaced about 22 ms apart. The recorder checks numbering, offset, count and final timestamp. Repeat a full run after `Missing app samples`.

Use [2, 10) seconds from each segment. `appGapsUs` contains application intervals in microseconds. `appFrames` counts those intervals and `appNs` sums their duration in nanoseconds. `gapsNs` contains intervals from the selected source. Keep segments and devices separate. [FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) completion, application submission, video encoding and optical presentation measure different stages.

```sh
node scripts/compare.mjs dist/abba.json dist/baab.json
```

For [InkLab checks](../reports/inklab.md), copy the [scenario](../tests/inklab/mono3d.mjs) to the generated app’s `e2e/scenarios/` and run `inklab-e2e dist/bench --scenario mono3d --scenario-timeout 290000 --no-video`. Use a device for performance claims.

<a id="在眼镜上核对固定画面"></a>

## Fixed poses

Run `npm run poses -- dist/poses --lang=en` outside timing. Open the generated app at the first pose on an idle device. Keep it in the foreground without notifications.

```sh
python3 -B benchmarks/poses.py --serial "$SERIAL" --advance --out dist/poses-rg.json
```

`--advance` sends 63 Enter events. The script waits 6.2 seconds after the first marker to let system hints clear. It pauses each path after submission three and reads a whole-screen PNG via ADB. It verifies foreground state, order and markers and stores paired SHA-256 digests. The 32 images in each path must be distinct. If PNGs differ, check pixels for overlays or encoding changes. Matching fixed poses cannot establish optical latency.
