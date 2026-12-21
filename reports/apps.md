# Application benchmarks on RG glasses

**English** · [简体中文](apps.zh-CN.md) · [Overview](../README.md#device-benchmarks) · [24 CSV rows](data/apps.csv) · [Isolated buffering comparison](mono3d.md)

Results from 2026-12-20 show **original → optimized test build**. Both applications changed scheduling and rendering. The figures measure the whole update. Some windows overlap, so these gains cannot be combined.

## Party games

《整活派对》 kept game logic at 30 Hz. Release v1.1.1 used timer-driven direct drawing. The test build adapted Canvas Boost v0.1.0, synchronized drawing to display callbacks, alternated canvases, interpolated motion and reused some textures. Later menu, results and sound changes were outside this two-device comparison.

Each item ran for eight seconds. Steady results exclude the first second of each segment. The 17 regular games are a subset of the 24 items. The others include the lobby, free play, settings, target practice, drawing tests, a guessing game and head control. Continuous timing includes the first second, page changes and loading from the first item through the last, excluding app startup. Casting and recording were off.

| Device | Workload | Mean FPS | Change | Worst second (frames) | P95 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| RG 1 | Color · 17 games, steady | 23.25 → 59.32 | +155.08% | 14 → 56 | 66.83 → 16.71 |
| RG 1 | Color · 24 items, steady | 22.97 → 59.00 | +156.88% | 12 → 47 | 66.83 → 16.71 |
| RG 1 | Color · 24 items, continuous | 23.06 → 58.68 | +154.49% | 10 → 39 | 66.83 → 16.71 |
| RG 1 | Green · 17 games, steady | 22.01 → 59.29 | +169.33% | 13 → 54 | 66.83 → 16.71 |
| RG 1 | Green · 24 items, steady | 21.94 → 59.08 | +169.22% | 10 → 50 | 66.83 → 16.71 |
| RG 1 | Green · 24 items, continuous | 21.92 → 58.72 | +167.83% | 7 → 40 | 66.83 → 16.71 |
| RG 2 | Color · 17 games, steady | 19.89 → 59.59 | +199.61% | 10 → 57 | 67.07 → 16.77 |
| RG 2 | Color · 24 items, steady | 19.23 → 59.52 | +209.60% | 10 → 53 | 67.09 → 16.77 |
| RG 2 | Color · 24 items, continuous | 19.29 → 59.34 | +207.53% | 8 → 53 | 67.09 → 16.77 |
| RG 2 | Green · 17 games, steady | 19.77 → 59.55 | +201.26% | 9 → 56 | 67.07 → 16.77 |
| RG 2 | Green · 24 items, steady | 18.99 → 59.49 | +213.32% | 9 → 55 | 83.82 → 16.77 |
| RG 2 | Green · 24 items, continuous | 18.98 → 59.32 | +212.61% | 7 → 54 | 83.82 → 16.77 |

RG 1 reached a minimum of 56 frames in a full second during steady full-color games. The continuous run averaged 58.68 FPS with a low of 39 frames in one second. The continuous green run dipped to 40.

Two additional RG 2 runs alternated direct and buffered modes using different debug packages. The reported system render rate moved from 60 Hz before the reverse run to 30 Hz in the middle and toward the end. These runs stayed separate and were excluded from estimates of buffering alone.

<a id="看穿的机械结构线稿"></a>

## Mechanism viewer

《看穿》 started from `f6793df`. The optimized build implemented its own queue inspired by Chuzhaoba, reused projections and stationary parts, batched lines and optionally ran geometry in Wasm. It did not use the Boost library directly. These data cover S162 and S203. S225 received functional and visual checks without a full two-device timing run.

### S162 grouped tests

The catalog covers the home assistant and 50 offline mechanisms, five seconds each. Input covers intro, part selection and playback. Long scenes use extended motion. Head turns inject predefined orientations during playback. Each segment drops 250 ms at both ends.

| Device | Workload | Mean FPS | Change | Worst second (frames) | P95 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| RG 1 | Catalog · 51 scenes | 18.69 → 55.40 | +196.34% | 11 → 25 | 116.95 → 33.41 |
| RG 1 | Input · 13 scenes | 18.43 → 53.79 | +191.90% | 9 → 44 | 133.65 → 33.41 |
| RG 1 | Long · 11 scenes | 15.97 → 53.46 | +234.86% | 10 → 43 | 167.07 → 33.41 |
| RG 1 | Head turns · 8 scenes | 29.60 → 52.65 | +77.89% | 18 → 42 | 116.95 → 33.41 |
| RG 2 | Catalog · 51 scenes | 18.24 → 57.30 | +214.12% | 9 → 46 | 117.34 → 16.78 |
| RG 2 | Input · 13 scenes | 18.03 → 54.44 | +201.97% | 11 → 46 | 134.14 → 33.53 |
| RG 2 | Long · 11 scenes | 16.27 → 54.42 | +234.51% | 11 → 44 | 150.90 → 33.53 |
| RG 2 | Head turns · 8 scenes | 26.60 → 53.98 | +102.95% | 19 → 44 | 100.62 → 33.53 |

For at least 45 displayed frames in every full second, RG 1 passed 48/51 catalog scenes and RG 2 passed 51/51. The RG 1 lows were 25 for the zipper, 42 for the freewheel and 44 for the differential. RG 2 dipped to 44 in the long and head-turn groups.

### Complete playback

The full app retained the actual page, sensor callbacks and touchpad handling. A tap was injected over USB once the exploded view settled. Page markers delimit playback through its natural end. These windows keep both ends and exclude trimmed duplicates.

| Device | Workload | Mean FPS | Change | Worst second (frames) | P95 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| RG 1 | Differential · S162 | 13.49 → 44.91 | +232.95% | 10 → 40 | 133.65 → 33.41 |
| RG 2 | Differential · S203 | 14.12 → 47.70 | +237.86% | 12 → 43 | 134.14 → 33.53 |
| RG 2 | Wind-up car · S203 | 15.58 → 51.46 | +230.31% | 12 → 45 | 134.11 → 33.53 |
| RG 2 | Bicycle freewheel · S203 | 13.76 → 53.47 | +288.46% | 11 → 46 | 134.14 → 33.53 |

The differential averaged 44.91 and 47.70 FPS with worst seconds of 40 and 43 frames. Each callback advanced motion by at most 100 ms. Slow callbacks can lengthen playback, so each run uses its own complete interval.

## Reading the data

Both apps used 480 × 352 and Ink `0.21.1-rc.20261207115832`. Perfetto FrameTimeline provides completion times for distinct displayed frames associated with the target main buffer layer. Dropped frames are excluded. Game logic, submission and video encoding use separate clocks.

- FPS is the total interval count × 10⁹ divided by total nanoseconds, pooling only within-segment intervals. Changes use unrounded means.
- The worst second is the minimum count over complete windows (t, t + 1 s] starting at actual display events. P95 is the sorted interval at rank `ceil(0.95 × N)`.
- The [original CSV](data/apps.csv) keeps its Chinese headers. Columns 1–6 identify app, device, workload, segment count and builds. Columns 7–11 and 12–16 contain interval count, total nanoseconds, mean FPS, worst second and P95 for each build. Column 17 is the change. Counts and durations let you recompute means and gains. P95 and the worst second require original traces, which are excluded along with serials, screenshots and packages.
