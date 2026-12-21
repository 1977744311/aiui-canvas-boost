# AIUI Canvas Boost

**English** · [简体中文](README.zh-CN.md)

**Frame scheduling and double buffering for Canvas 2D on Rokid AIUI glasses.** Draw a complete frame in one callback. Canvas Boost clears the canvas, schedules the next draw and submits the frame. Use it for animation, games, live charts or projected 3D scenes.

[Quick start](#quick-start) · [API](docs/api.md) · [Demo](#try-it-on-aiui) · [Device benchmarks](#device-benchmarks) · [Agent skill](#agent-skill) · [Changelog](CHANGELOG.md)

<a id="整体架构"></a>

## How it works

![Animation, games, charts and 3D scenes share a Canvas 2D callback. Canvas Boost schedules frames, alternates buffers and prioritizes input before submission to Rokid AIUI.](docs/architecture.en.svg)

While the canvas thread processes one frame, the script can prepare the next on a second surface. The [v0.4.0 core](canvas-boost.js) runs offline as a single JS file with no runtime dependencies. Add [static layers](canvas-layers.js) or [line batches](canvas-lines.js) only when useful.

<a id="快速接入"></a>

## Quick start

Copy [canvas-boost.js](canvas-boost.js) and [LICENSE](LICENSE) into your app’s `lib/` folder. Paste this page into `pages/index/index.ink` to draw animated bars.

```html
<script def>{}</script>
<script setup>
import wx from 'wx'
import { createRenderer } from '../../lib/canvas-boost.js'

export default {
  onReady() {
    this.loop = createRenderer({
      context: wx.createCanvasContext('scene'),
      width: 480, height: 352,
      doubleBuffer: true
    })
    this.loop.start((ctx, dt, seconds) => {
      ctx.fillStyle = '#62ff87'
      for (let i = 0; i < 32; i++) {
        const h = 94 + 68 * Math.sin(seconds * 4 - i * 0.35)
        ctx.fillRect(18 + i * 14, 176 - h / 2, 10, h)
      }
    })
  },
  onHide() { this.loop?.pause() },
  onShow() { this.loop?.resume() },
  onUnload() { this.loop?.destroy() }
}
</script>
<page>
  <canvas id="scene" class="scene" width="480" height="352"/>
</page>
<style>
.scene { width:480px; height:352px; }
</style>
```

Use the supplied `ctx` every frame. Both time values are in seconds. Keep drawing synchronous. When adding Boost to an existing page, merge lifecycle handlers, replace the canvas’s old loop and leave `flush()` to Boost. After a tap, `requestImmediate()` discards a stale queued frame and draws directly on the next scheduled update.

<a id="复用已有的绘制代码"></a>

Replace the bars with your own drawing code. Cache context-bound renderers [per context](benchmarks/scenes.js). [Chuzhao3D](https://github.com/1977744311/aiui-chuzhao3d) shows how to [draw a 3D plane](https://github.com/1977744311/aiui-chuzhao3d/blob/main/examples/aiui/pages/index/index.ink). Any renderer that can draw a complete frame to the supplied Canvas 2D context can use this loop.

### Try it on AIUI

With Node.js 22+, run `npm run demo -- dist/demo-en --lang=en` and open `dist/demo-en` in AIUI Studio. Tap or press Enter to toggle direct and buffered drawing. [Demo source](examples/demo/pages/index/index.ink)

<img src="docs/demo.en.png" width="480" alt="Rotating wireframe ring in InkLab with the buffered mode, submission rate and tap control">

*InkLab preview. The counter measures app submissions. The tables below use frames displayed by Android.*

<a id="什么时候值得用"></a>

## When to buffer

- **Try buffering** for continuous full redraws with substantial work on both the script and canvas threads. Boost falls back to direct drawing when offscreen canvases are unavailable.
- **Keep a direct comparison** with `doubleBuffer: false` for incremental strokes, sparse updates, latency-sensitive input or large software-rendered pixel copies.
- **Budget for one frame of latency** and two extra surfaces. At 480 × 352, RGBA pixels alone take about 1.29 MiB, plus snapshots and host overhead.

<a id="真机实测"></a>

## Device benchmarks

Android compositor FPS on two generations of Rokid glasses. The [version tests](reports/versions.md) use double buffering on both sides. The [Mono3D tests](reports/mono3d.md) change only `doubleBuffer`.

| Workload | Comparison | RG 1 | RG 2 |
| --- | --- | ---: | ---: |
| [Boost](reports/versions.md) · 2,048 background cells | v0.1.0 → v0.4.0 | 40.50 → **59.57** | 42.48 → **59.64** |
| [Boost](reports/versions.md) · Grid and 4,096 lines | v0.1.0 → v0.4.0 | 22.93 → **35.07** | 26.21 → **42.06** |
| [Boost](reports/versions.md) · Early submit, 4,096 lines | v0.1.0 → v0.4.0 | 38.73 → **38.99** | 40.07 → **37.54** |
| [Mono3D](reports/mono3d.md) · Canvas, 96 segments | Direct → buffered | 29.93 → **58.95** | 29.82 → **59.66** |
| [Mono3D](reports/mono3d.md) · Wasm, 6,144 triangles | Direct → buffered | 13.76 → **16.57** | 18.50 → **22.27** |

Caching complex backgrounds produced the clearest gains. Early submission alone reduced RG 2 FPS by **6.31%** in the dense line test and remains opt-in. With direct input requests every 250 ms, v0.2.0 reduced the P95 frame interval from about 50 to 33 ms on both generations.

<details>
<summary>Application results and what changed</summary>

Whole-app comparisons include multiple changes. Party games used a local adaptation, the mechanism viewer implemented its own queue and Chuzhaoba used an earlier implementation.

| Application | Comparison | RG 1 | RG 2 |
| --- | --- | ---: | ---: |
| [Party games](reports/apps.md) · 17 games, steady state | Whole app | 23.25 → **59.32** | 19.89 → **59.59** |
| [Party games](reports/apps.md) · 24 items including transitions | Whole app | 23.06 → **58.68** | 19.29 → **59.34** |
| [Mechanism viewer](reports/apps.md#mechanism-viewer) · Menu and 50 mechanisms | Whole app | 18.69 → **55.40** | 18.24 → **57.30** |
| [Mechanism viewer](reports/apps.md#mechanism-viewer) · Full differential animation | Whole app | 13.49 → **44.91** | 14.12 → **47.70** |
| [Chuzhaoba](reports/history.md) · Two-player matches | Whole app | 17.11 → **42.37** | — |
| [Chuzhaoba](reports/history.md) · Menu carousel | Direct → buffered | 27.10 → **47.45** | — |

[Application CSV](reports/data/apps.csv) · [Pooled results](reports/results.md)

</details>

[Device screenshots](reports/mono3d.md#fixed-poses) · [InkLab checks](reports/inklab.md) · [Reproduce](benchmarks/README.md)

<a id="使用-skill"></a>

## Agent skill

```sh
npx skills add 1977744311/aiui-canvas-boost --skill aiui-canvas-boost
```

Try asking the [skill](skills/aiui-canvas-boost/SKILL.md) to “Review this AIUI page with $aiui-canvas-boost. Preserve the interactions, add a buffering switch and compare the same scene for output, input response and frame rate.”

<a id="本地开发"></a>

## Development

Use Node.js 22+ with no npm dependencies. Run `npm test`, `npm run check` and optionally `python3 -B tests/capture_test.py` for the Android recorder.

| Task | npm scripts |
| --- | --- |
| Create a fresh AIUI project | `demo`, `bench`, `pixels`, `poses`, `versions` |
| Recalculate published results | `report`, `report:versions` |

These scripts default to the original Chinese templates. Append `--lang=en` after npm’s argument separator, for example `npm run report -- --lang=en`. See the [Mono3D](benchmarks/README.md) and [version](benchmarks/versions/README.md) guides for captures and package checks.

<a id="许可"></a>

## License

Independent community project under [MIT](LICENSE). Benchmarks include selected files from [AIUI Mono3D](https://github.com/EasonZhu1997/AIUI-Mono3D) under its [MIT license](benchmarks/mono3d/LICENSE). The library and skill run independently of those files.
