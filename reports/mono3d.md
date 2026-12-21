# Mono3D with direct drawing and double buffering

**English** · [简体中文](mono3d.zh-CN.md) · [Run the test](../benchmarks/README.md) · [All segments](results.md) · [InkLab](inklab.md) · [License](../benchmarks/mono3d/LICENSE)

On 2026-12-20 we ran [AIUI Mono3D’s four rings](https://github.com/EasonZhu1997/AIUI-Mono3D/tree/a95d2ad5d56d5a3ceb6889b009bc357aca6fb715) on Rokid glasses. Both arms used Canvas Boost and the same draw functions. Only `doubleBuffer` changed. These results describe this workload and cannot rank the two projects or predict gains in another app.

## RG 1 display timing

System 1.31.009, Android 12, Ink 0.21.1-rc.20261207115832. One unit, two orders, 32 segments. Display timing uses actual DisplayFrame completion times for the main buffer layer. Lower P95 intervals are better.

| Workload | Direct FPS | Buffered FPS | Change | P95 ms, direct → buffered |
| --- | ---: | ---: | ---: | ---: |
| Canvas, 96 segments | 29.93 | 58.95 | +96.96% | 33.41 → 16.71 |
| Canvas, 384 segments | 10.55 | 15.96 | +51.24% | 133.65 → 83.53 |
| Wasm, 1,536 triangles | 16.59 | 19.89 | +19.86% | 83.53 → 66.83 |
| Wasm, 6,144 triangles | 13.76 | 16.57 | +20.41% | 116.95 → 100.24 |

The 96-segment case ran at 29.99 → 59.10 FPS in the first order and 29.87 → 58.79 FPS in reverse. With 384 segments the buffered mean reached only 15.96 FPS.

The 6,144-triangle case varied considerably, from 9.66 → 11.26 FPS to 17.87 → 21.86 FPS in reverse. Both paths sped up. Temperature, scheduling and other system activity were not isolated. Pooled rates weight by duration and keep every valid window.

[RG 1 timings](data/mono3d-rg.json) · 5,793 display intervals

## RG 2 display timing

System 1.31.012, Android 14, Ink 0.21.1-rc.20261207115832. One unit, two orders, 32 segments. Perfetto clock snapshots aligned BOOTTIME to logs. Offset spread was 104 ns and 52 ns. Two independent log streams matched across 5,207 and 5,186 submission timestamps including segment edges.

| Workload | Direct FPS | Buffered FPS | Change | P95 ms, direct → buffered |
| --- | ---: | ---: | ---: | ---: |
| Canvas, 96 segments | 29.82 | 59.66 | +100.03% | 33.54 → 16.76 |
| Canvas, 384 segments | 13.17 | 24.00 | +82.17% | 83.84 → 50.30 |
| Wasm, 1,536 triangles | 23.66 | 28.98 | +22.45% | 67.07 → 33.54 |
| Wasm, 6,144 triangles | 18.50 | 22.27 | +20.43% | 67.08 → 50.31 |

All four buffered windows at 96 segments were near 59.66 FPS. At 1,536 triangles the mean approached 29 FPS but the 1% low was 14.91 FPS. A stable 30 FPS would require less work per frame. Each generation had only one unit.

[RG 2 timings](data/mono3d-rg2.json) · 7,006 display intervals

## RG 2 window swaps

Two separate runs used gfxinfo SwapBuffers on the same system version. Swaps per second were 29.70 → 59.06 for 96 segments, 13.02 → 21.88 for 384 segments, 23.11 → 28.94 for 1,536 triangles and 18.40 → 22.18 for 6,144 triangles. The query itself can affect timing. Display statistics exclude these runs.

[RG 2 swaps](data/mono3d-rg2-swap.json) · 6,885 swap intervals

<a id="真机画面是否相同"></a>

## Fixed poses

Outside timing runs, we drew eight poses per workload in each mode, repeated the same pose and paused after the third submission. ADB took external whole-screen captures. SHA-256 comparisons checked full PNGs. All 32 direct images and all 32 buffered images within each device were distinct.

| Device | Identical PNGs | Digests |
| --- | ---: | --- |
| RG | 32 / 32 | [32 pairs](data/poses-rg.json) |
| RG 2 | 31 / 32 | [32 original pairs](data/poses-rg2.json) |

Only the first RG 2 pair differed, at zero seconds with 96 segments. Both captures matched when repeated after the system hint cleared. The original score remains 31/32.

| First direct frame with system hint | Retake after the hint, identical paths |
| --- | --- |
| ![System hint at launch](../docs/rg2-start.png) | ![Same pose after settling](../docs/rg2-steady.png) |

- The first direct hash matched the launch screenshot. That image differed from the stable retake by 1,405 pixels in rows 355–368, below canvas rows 0–351.
- In a separate run both modes matched before the hint vanished. The same pose changed by 1,185 pixels in rows 355–368 after the hint cleared. Seven subsequent screenshots matched the stable retake.
- Only the initial buffered hash survives. Neither later run reproduced that hash, so the original difference cannot be attributed entirely to the hint. [Retake details](data/poses-rg2-recheck.json) · [Hint capture](../docs/rg2-hint.png)

A one-frame pipeline delay can show different motion at the same wall-clock time. [In-app readbacks](inklab.md) also behaved differently. [Repeat the pose check](../benchmarks/README.md#fixed-poses)

## Recalculate

Both devices used the [same Boost source](https://github.com/1977744311/aiui-canvas-boost/blob/ec8efa93dd9767b036e79292758bf0f92578a29e/canvas-boost.js), SHA-256 `06861f1e6be713c0158eadc404c45b282df5fef6ecfe4594b32ded5d9076049c`. The bundled skill used identical JS.

```sh
node scripts/compare.mjs reports/data/mono3d-rg.json
node scripts/compare.mjs reports/data/mono3d-rg2.json
node scripts/compare.mjs reports/data/mono3d-rg2-swap.json
node scripts/report.mjs --lang=en
```

- [Page](../benchmarks/app/pages/index/index.ink) · [Workloads](../benchmarks/scenes.js) · [Recorder](../benchmarks/capture.py). The foreground page used 480 × 352 and USB power. Camera, recording and per-frame readback were off. Both orders ran in the same verified package per device and measurement source.
- A draws directly on rAF. B flushes previous offscreen commands at refresh, records the next frame in a follow-up task and copies the previous image to the page. B adds one frame of latency. Neither arm sets an FPS cap. Geometry and camera use elapsed time. Lines and meshes are distinct workloads.
- Each 12-second segment uses [2, 10) seconds. ABBA was followed by BAAB with reversed workloads. Each combination has four windows. Both interval endpoints must be inside a window. Total effective duration is slightly under 32 seconds. All slow frames remain.
- FPS pools interval counts and seconds. Changes use unrounded rates. Recompute P95 and 1% low over pooled intervals. No optical latency, sustained thermal, battery or mixed AR recording measurements were made.
- Invalid clocks, exits and fallback invalidate a run. The initial RG 2 trace used BOOTTIME and was rejected by the then MONOTONIC-only recorder. Short SurfaceFlinger latency checks on both units provided no usable presentation records.
- Two more RG 2 attempts lost submission timestamps, receiving 0 of 272 in segment 7 and 240 of 358 in the first segment. Both were excluded. Spreading log batches between segments allowed a complete rerun without changing rendering or measurement windows.
- RG 1 display and RG 2 swap runs used [end-of-segment logging](https://github.com/1977744311/aiui-canvas-boost/blob/daee344d61f56eb94e2c906b2279a5ce27724663/benchmarks/app/pages/index/index.ink). RG 2 display runs used [batched logging](https://github.com/1977744311/aiui-canvas-boost/blob/ada60ffe7145452303f7f5f66bc27e3a0c20a5ef/benchmarks/app/pages/index/index.ink). The RG 2 display and swap runs have no frame-by-frame pairing.
