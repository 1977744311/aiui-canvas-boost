# Early implementation in Chuzhaoba

**English** · [简体中文](history.zh-CN.md) · [Overview](../README.md#device-benchmarks) · [Standalone library measurements](versions.md)

These two tests cover the in-game predecessor in 《出招吧！》 on 2026-12-19. RG-glasses, system 1.31.009, Ink `0.21.1-rc.20261207115832`, 480 × 352.

## Menu carousel

The older seven-character menu cycled through pairs every nine seconds. Every frame used high quality and full color. The first five groups ran for 66 seconds each and the reverse check for 132 seconds.

| Scene and delivery | Submit FPS | Display FPS | Display 1% low |
| --- | ---: | ---: | ---: |
| Original | 21.16 | 11.05 | 5.99 |
| Replace 3D only | 22.83 | 11.50 | 5.84 |
| New 3D, direct rAF | 27.19 | 27.10 | 13.81 |
| Old 3D, buffered rAF | 42.86 | 42.85 | 25.91 |
| New 3D, buffered rAF | 47.50 | 47.45 | 27.76 |
| Full port, reverse order | 47.41 | 47.39 | 26.19 |

With the same new 3D code and requestAnimationFrame, direct and buffered drawing displayed 27.10 and 47.45 FPS. The original also used a different timer. These results cover continuous motion. Initial switching and button latency need separate measurements.

## Whole-game update

Two offline debug builds ran Cat and Sheep mirror matches in color and green with adaptive quality and Wasm. Fixed seeds covered entrance through victory, including effects, UI, move selection and highlight captures. Live networking, voice, head sensing and mixed AR recording were excluded. The first 12 frames warmed caches and queues. Warm-device runs and slow frames stayed in the data.

| Build | Matches | Display FPS | Clash FPS | Intervals over 100 ms |
| --- | ---: | ---: | ---: | ---: |
| v1.4.12 baseline | 4 | 17.11 | 16.94 | 66 / 6,002 |
| v1.4.14 implementation | 16 | 42.37 | 40.79 | 0 / 58,955 |

The update ran three consecutive sets of four games and four fresh starts. It also changed Wasm scene queues, model reuse, effect sampling, adaptive quality, selection and screenshot timing. **The 2.48× ratio covers the full update.** The warm color Sheep match averaged 32.37 FPS and dropped to 20 frames in one second. Only 1/16 matches met the original 25 FPS target for all four 1% lows across gameplay and display clocks, in both full-match and clash windows.

## Recalculate

```sh
node scripts/report.mjs --lang=en
```

[Per-match results](results.md) · [Match intervals](data/matches.json) · [Menu intervals](data/menu.json)

- `appFrames` counts completed application frames over `appNs`. `quality` stores low, medium and high counts.
- [FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) associates the target main buffer layer with actual display completion times. Drop discarded buffers, deduplicate frames and trim 250 ms from each end of every window. `gapsNs` holds adjacent intervals in nanoseconds.
- `clashes` contains half-open index ranges into `gapsNs`. Both endpoints of a counted interval fall in the same clash. Never subtract timestamps across clips.
- Divide pooled interval count by pooled seconds for FPS. P95 uses rank `ceil(0.95 × N)`. The 1% low uses the slowest `ceil(N/100)` intervals.
- Relative gaps allow recalculation. The game, player data, wall-clock times and original traces are excluded, so the match and system-layer selection cannot be replayed from this repository.
