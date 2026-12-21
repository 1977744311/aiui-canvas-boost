# Canvas Boost on two generations of RG glasses

**English** · [简体中文](versions.zh-CN.md) · [Overview](../README.md#device-benchmarks) · [Reproduce](../benchmarks/versions/README.md) · [Workloads](../benchmarks/versions/workload.js) · [API](../docs/api.md)

What changes for an app already using v0.1.0 double buffering? Caching a complex, static background gave the most consistent gains.

- **Static content.** For a 2,048-cell grid and a moving hand, display FPS rose by 47.09% on RG 1 and 40.40% on RG 2. With 4,096 moving lines and three optimizations together, the gains were 52.97% and 60.50%. Both scenes improved in every run on both devices.
- **Input.** With direct requests every 250 ms, v0.2.0 reduced P95 from 50.12 to 33.41 ms on RG 1 and from 50.29 to 33.53 ms on RG 2. Average RG 1 FPS improved by only 0.26%.
- **Batching and early submission.** Batching 4,096 segments alone improved FPS by 3.20% and 2.95%. Early submission alone changed RG 1 from 38.73 to 38.99 FPS and RG 2 from 40.07 to 37.54 FPS. Three of eight RG 2 B segments ran at 30.70–30.83 FPS. All were included in the 6.31% regression. Test the default first.
- **Near the refresh limit.** Many standard scenes were already near 60 FPS. Batching and early submission each cost about 0.21% on the RG 1 512-line scene. Under heavy load, the default four-ring scene lost 0.43% on RG 2. Its RG 1 baseline ranged from 14.61 to 21.39 FPS across runs, so the pooled gain cannot be attributed to a specific feature.

## What changed

Each package runs both builds on one 480 × 352 page with matching geometry, colors, motion, stroke grouping, rAF and buffering. Both request direct drawing on input. See separate [direct versus buffered](mono3d.md) and [whole-app](apps.md) comparisons.

| Workload | A · v0.1.0 | B · Standard | B · Heavy, all v0.4.0 |
| --- | --- | --- | --- |
| Input | 32 moving bars, 60 FPS cap, timed `requestImmediate()` | v0.2.0, `update` and `refillAfterInput` every 250 ms | Same features every 125 ms |
| Background | Redraw the background and hand | v0.3.0, prewarm 180 ticks and redraw the hand | Reuse a 64 × 32 grid |
| Line batches | JS, one stroke per 128 segments | v0.4.0, `ink:compiler` for 512 segments | 4,096 segments in 32 batches |
| Early submission | Same JS strokes | v0.4.0, JS and checkpoints during draw | 4,096 segments with three checkpoints |
| Mixed | Redraw the background and lines | v0.4.0, layer cache, batching and early submission | 2,048 cells and 4,096 lines, all three features |
| Rings | Original Mono3D with per-context drawers | v0.4.0 defaults, 96 segments | Defaults, 384 segments |

Input pulses measure intervals under frequent direct draws. Physical button-to-lens latency is outside the test. Prewarming finishes before timing. The v0.3.0 row uses the v0.2.0 core, which is byte-identical, and v0.3.0 layers. Each row compares against v0.1.0. Gains across rows cannot be added.

## Results

Higher display FPS and lower P95 intervals are better. The 1% low is the reciprocal of the average duration of the slowest 1% of intervals. Changes use unrounded display rates. Submit FPS helps diagnose delivery.

### Heavy load · RG 1

| Workload | Version B | Display FPS (A → B) | Change | P95 ms (A → B) | 1% low (A → B) | Submit FPS (A → B) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Direct every 125 ms | 0.4.0 | 44.55 → 47.68 | +7.05% | 50.12 → 33.41 | 16.63 → 27.36 | 51.89 → 54.70 |
| 2,048 background cells | 0.4.0 | 40.50 → 59.57 | +47.09% | 33.41 → 16.71 | 27.79 → 41.28 | 40.49 → 59.76 |
| Batch 4,096 lines | 0.4.0 | 38.70 → 39.94 | +3.20% | 33.41 → 33.41 | 25.10 → 26.83 | 38.65 → 39.91 |
| Early submit, 4,096 lines | 0.4.0 | 38.73 → 38.99 | +0.67% | 33.41 → 33.41 | 25.94 → 26.83 | 38.75 → 38.97 |
| Grid and 4,096 lines | 0.4.0 | 22.93 → 35.07 | +52.97% | 66.83 → 50.12 | 11.40 → 18.42 | 22.90 → 35.02 |
| Rings, 384 segments | 0.4.0 | 18.78 → 19.67 | +4.72% | 66.83 → 66.83 | 11.97 → 11.97 | 18.78 → 19.68 |

Display FPS per run (A → B)

| Workload | 1 · ABBA | 2 · BAAB | 3 · ABBA | 4 · BAAB |
| --- | ---: | ---: | ---: | ---: |
| Direct every 125 ms | 44.48 → 46.40 | 44.36 → 48.71 | 44.86 → 46.93 | 44.48 → 48.69 |
| 2,048 background cells | 41.12 → 59.86 | 40.24 → 59.35 | 40.28 → 59.48 | 40.36 → 59.61 |
| Batch 4,096 lines | 39.27 → 40.62 | 38.18 → 39.53 | 38.69 → 39.95 | 38.65 → 39.65 |
| Early submit, 4,096 lines | 38.86 → 39.15 | 38.69 → 38.65 | 38.82 → 39.10 | 38.56 → 39.06 |
| Grid and 4,096 lines | 15.00 → 21.52 | 25.72 → 39.82 | 25.49 → 39.32 | 25.47 → 39.48 |
| Rings, 384 segments | 14.61 → 14.61 | 21.39 → 21.18 | 17.83 → 21.51 | 21.25 → 21.30 |

### Heavy load · RG 2

| Workload | Version B | Display FPS (A → B) | Change | P95 ms (A → B) | 1% low (A → B) | Submit FPS (A → B) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Direct every 125 ms | 0.4.0 | 44.89 → 48.28 | +7.57% | 50.30 → 33.54 | 18.26 → 29.81 | 51.65 → 55.15 |
| 2,048 background cells | 0.4.0 | 42.48 → 59.64 | +40.40% | 33.54 → 16.77 | 29.82 → 59.62 | 42.40 → 59.63 |
| Batch 4,096 lines | 0.4.0 | 40.13 → 41.31 | +2.95% | 33.54 → 33.54 | 29.81 → 29.81 | 40.08 → 41.28 |
| Early submit, 4,096 lines | 0.4.0 | 40.07 → 37.54 | -6.31% | 33.54 → 33.54 | 29.81 → 29.80 | 40.03 → 37.61 |
| Grid and 4,096 lines | 0.4.0 | 26.21 → 42.06 | +60.50% | 50.31 → 33.54 | 19.87 → 27.82 | 26.18 → 42.09 |
| Rings, 384 segments | 0.4.0 | 22.78 → 22.68 | -0.43% | 50.31 → 50.31 | 19.08 → 18.35 | 22.77 → 22.71 |

Display FPS per run (A → B)

| Workload | 1 · ABBA | 2 · BAAB | 3 · ABBA | 4 · BAAB |
| --- | ---: | ---: | ---: | ---: |
| Direct every 125 ms | 45.20 → 48.44 | 44.60 → 48.46 | 44.35 → 48.74 | 45.39 → 47.49 |
| 2,048 background cells | 42.41 → 59.64 | 42.91 → 59.64 | 42.37 → 59.64 | 42.24 → 59.64 |
| Batch 4,096 lines | 40.06 → 41.18 | 40.47 → 41.61 | 39.97 → 41.14 | 40.01 → 41.31 |
| Early submit, 4,096 lines | 39.92 → 36.19 | 40.69 → 41.90 | 39.80 → 36.06 | 39.89 → 36.03 |
| Grid and 4,096 lines | 26.14 → 42.06 | 26.45 → 42.35 | 26.28 → 41.70 | 25.96 → 42.15 |
| Rings, 384 segments | 22.72 → 22.66 | 22.87 → 22.79 | 22.72 → 22.57 | 22.79 → 22.69 |

### Standard load · RG 1

| Workload | Version B | Display FPS (A → B) | Change | P95 ms (A → B) | 1% low (A → B) | Submit FPS (A → B) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Direct every 250 ms | 0.2.0 | 51.33 → 51.47 | +0.26% | 50.12 → 33.41 | 17.96 → 26.94 | 55.34 → 55.45 |
| 180 dial ticks | 0.3.0 | 59.23 → 59.42 | +0.31% | 16.71 → 16.71 | 29.93 → 35.21 | 59.43 → 59.54 |
| Batch 512 lines | 0.4.0 | 59.29 → 59.17 | -0.21% | 16.71 → 16.71 | 31.50 → 28.50 | 59.49 → 59.57 |
| Early submit, 512 lines | 0.4.0 | 59.42 → 59.29 | -0.21% | 16.71 → 16.71 | 35.21 → 31.50 | 59.70 → 59.72 |
| Dial and 512 lines | 0.4.0 | 59.48 → 59.60 | +0.21% | 16.71 → 16.71 | 37.41 → 42.75 | 59.79 → 59.73 |
| Rings, 96 segments | 0.4.0 | 59.29 → 59.60 | +0.53% | 16.71 → 16.71 | 31.50 → 42.75 | 59.68 → 59.59 |

### Standard load · RG 2

| Workload | Version B | Display FPS (A → B) | Change | P95 ms (A → B) | 1% low (A → B) | Submit FPS (A → B) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Direct every 250 ms | 0.2.0 | 51.57 → 54.39 | +5.47% | 50.29 → 33.53 | 19.17 → 29.82 | 55.55 → 58.39 |
| 180 dial ticks | 0.3.0 | 59.65 → 59.65 | 0.00% | 16.77 → 16.77 | 59.63 → 59.63 | 59.66 → 59.64 |
| Batch 512 lines | 0.4.0 | 59.64 → 59.64 | 0.00% | 16.77 → 16.77 | 59.59 → 59.59 | 59.65 → 59.66 |
| Early submit, 512 lines | 0.4.0 | 59.64 → 59.64 | +0.01% | 16.77 → 16.77 | 59.59 → 59.59 | 59.63 → 59.62 |
| Dial and 512 lines | 0.4.0 | 59.64 → 59.64 | 0.00% | 16.77 → 16.77 | 59.61 → 59.59 | 59.64 → 59.66 |
| Rings, 96 segments | 0.4.0 | 59.64 → 59.64 | 0.00% | 16.77 → 16.77 | 59.63 → 59.63 | 59.65 → 59.63 |

## Method

One device per generation on 2026-12-21, Beijing time. Both used Ink `0.21.1-rc.20261207115832`. RG 1 ran Android 12 on `1.31.009-20261208-150201`. RG 2 ran Android 14 on `1.31.012-20261211-180201`. Package identifiers, first frames and foreground pages were checked. Screenshots were separate from timing. Screen recording was off.

- Six scenes per run, four segments each. ABBA was followed by BAAB in reverse scene order. Each segment lasted about six seconds, with gaps ≥170 ms. The window was [1, 5) seconds. There were four standard and eight heavy segments per scene and arm, 288 in all. Variability prompted a second complete heavy pair on both devices.
- Live logs lost the end marker for zero-based stage 22 of the first RG 2 heavy BAAB run. That entire pair was discarded and repeated. Wrong scene order, fallback, an inactive compiler, cache bypass or a missing required early submission invalidated a run.
- The [FrameTimeline parser](../benchmarks/frame_timeline.py) restricts results to the main buffer layer, removes dropped frames, deduplicates display tokens and aligns actual display completion times to logs using trace clock snapshots. [Recalculation](../scripts/version-report.mjs) pools within-segment intervals by device, workload and arm. FPS is interval count divided by total seconds. Page submissions use the first and last `onSubmit` timestamps and the interval count.
- Standard package `40e9eaa` was 22,058 bytes with receipt MD5 `438cce4acd6dba35725064bdd92fdf15`. Heavy package `397375d` was 22,369 bytes with MD5 `a055c6db016e46f2a52b2202cf58efca`. Standard allocated canvases per instance. Heavy reused two surfaces across stages. Both arms shared each package’s policy. The current reproduction page extends reuse to standard load and adds a stroke guard for fixed poses. Compare within a package.

### Fixed poses and thin lines

At 0.37 and 2.8 seconds per scene, the page paused after submission four. All **48 whole-screen PNG pairs** matched on glasses. The two times within each scene were distinct. Both devices used buffering and reported `stable` in the heavy test. These checks cover selected poses only.

Both InkLab builds reported `unstable`. Forcing buffering and caching produced 7/12 identical heavy pairs per build. Input, background and mixed scenes differed. With both arms drawing directly and bypassing static caches, each build and load passed 98 steps and matched 12/12 PNG pairs. These are guard-path checks. Device FPS excludes simulator data. See [stroke stability](../docs/api.md#stroke-stability).

| InkLab runtime | wasmSha256 |
| --- | --- |
| npm-ink-0.21.1 | `0805f88efb1b1222844a8807f069744f9f095d57b1e72c778cd70fccf8cfb81c` |
| npm-ink-0.22.0 | `7631b33c8f0976557fbf27b219996e6339740cfff6242fd1b3e95545f90cd986` |

### Data

| Device | Standard | Heavy | Fixed-pose SHA-256 |
| --- | --- | --- | --- |
| RG 1 | [48 segments](data/versions-rg.json) | [96 segments](data/versions-rg-stress.json) | [Standard](data/versions-rg-poses.json) · [Heavy](data/versions-rg-stress-poses.json) |
| RG 2 | [48 segments](data/versions-rg2.json) | [96 segments](data/versions-rg2-stress.json) | [Standard](data/versions-rg2-poses.json) · [Heavy](data/versions-rg2-stress-poses.json) |

Run `npm run report:versions -- --lang=en` to regenerate the tables. `npm run check` verifies both languages, measurements and image digests. Published data omits serial numbers, raw traces, installation packages and whole-screen images.
