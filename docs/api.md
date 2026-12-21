# Canvas 2D integration

**English** · [简体中文](api.zh-CN.md) · [Quick start](../README.md#quick-start) · [Architecture](../README.md#how-it-works) · [Working page](../examples/demo/pages/index/index.ink) · [Source](../canvas-boost.js)

## Create a renderer

Call `createRenderer(options)` once per mounted canvas. Obtain its 2D context with [wx.createCanvasContext](https://open.rokid.com/aiui/tutorials/interface/draw-on-canvas?lang=en-US&version=0.21.0) in `onReady`. Give one loop control of that context.

| Option | Behavior |
| --- | --- |
| `context` | Required page context with `flush()` support |
| `width`, `height` | Required positive integers matching the canvas pixel dimensions |
| `doubleBuffer` | Defaults to `true`. Set `false` for a direct reference |
| `fps` | Optional cap from 1 to 240. The default follows display callbacks. Late callbacks skip missed deadlines |
| `onSubmit(nowMs, frameId)` | Runs after the page flush returns. Associate metadata by ID. The callback measures submission time |
| `host` | Optional adapter with a millisecond `now()` clock, timer and animation frame scheduling and cancellation, and `createCanvas(w, h)` |

| Method | Behavior |
| --- | --- |
| `start(draw)` | Once per instance. Draw synchronously in `draw(ctx, dt, seconds, frameId, presentPrevious)`. The first frame has `dt=0` and ID 1. The fifth argument is optional |
| `requestImmediate()` | Make the next scheduled draw bypass the cap and queued frame. Requests coalesce. A paused loop stays paused |
| `pause()` | Cancel pending work and discard the queued frame. Keep offscreen surfaces unless `releaseOnPause` is set |
| `resume()` | Resume with `dt=0`. Elapsed seconds exclude the pause |
| `getStats()` | Return a snapshot for this instance |
| `destroy()` | Stop work and release references to callbacks, contexts and buffers. Recreate the renderer after a resize or remount |

## Frame order

1. A normal buffered draw records a full frame into canvas A.
2. At the next display callback Boost flushes A and schedules a follow-up task.
3. The script records the next frame into B. Boost copies A to the page, submits it, then swaps roles on the following cycle.
4. The queue holds at most one pending draw and one frame for delivery. Call `requestImmediate()` after `start` for a direct first frame or after input to discard the stale image.

Use the callback’s current `ctx`. Drawers bound to a context need a [per-context cache](../benchmarks/scenes.js). Release them when destroying the renderer.

Boost resets the transform, alpha and compositing mode, clears the surface and starts a new path. Its save/restore pair surrounds the callback. Balance any further saves, set styles explicitly and redraw every pixel you depend on. Keep resource loading, physics and application clocks outside this loop. Avoid async callbacks, nested timers and manual flushes. An exception from drawing or submission callbacks pauses the loop.

Buffered `onSubmit` normally receives the previous frame ID. Match screenshots, replay, audio and state by ID. Measure readback separately because repeated pixel reads can change the host drawing path.

## Diagnostics

`getStats()` reports `state` (idle, running, paused or destroyed), `mode` (direct or buffered), `scheduler` (raf or timer), `fallback`, `drawn`, `submitted`, `discarded`, `pending`, `lastSubmitMs` and `submitFps`. The rate starts at zero and updates over windows of at least one second. Pausing resets the window while keeping cumulative counters. A single urgent draw leaves the normal `mode` unchanged.

Without requestAnimationFrame the scheduler uses a timer. Missing offscreen support or failed transfers can force direct drawing. If a pattern copy fails the renderer tries `drawImage` on the same frame. A failed transfer can drop the image to avoid replaying application side effects. Check `blit` (`pattern`, `drawImage` or `null`), `fallback` and `fallbackCount` before counting a run as buffered.

For [device comparisons](../benchmarks/README.md), keep animation time, quality and content identical. Reverse the test order, check gestures and exercise hide/resume. Keep submission, display and video encoding rates separate. A large pixel copy or an already saturated display can make buffering slower.

## Input and resource options

All options below are optional. Boolean options in this section default to `false`.

| Option | Behavior |
| --- | --- |
| `update(nowMs, dt, seconds)` | Update state synchronously before selecting the canvas. Calling `requestImmediate()` here draws the new state directly in this cycle. Pause or destroy to cancel the cycle |
| `refillAfterInput` | If time permits, prepare another frame before the next refresh after an urgent direct draw. This can run an extra update and draw |
| `releaseOnPause` | Release both offscreen surfaces when paused and obtain new ones on resume. Clear application caches that hold old contexts |
| `profile` | Collect timing statistics over the most recent 120 samples per stage. Query sparingly |

Both `dt` and `seconds` use seconds. Advance by elapsed time to avoid consuming input twice or advancing physics on every callback. The cap retains its target cadence, tolerates slightly early callbacks and skips catch-up after long pauses.

`getStats().profile` covers `update`, `draw`, `blit`, `flush` and `submitGap`. Each stage exposes `samples`, `meanMs`, `p95Ms` and `maxMs` on the script side. `submitGap` tracks page submissions and resets across pauses. Measure display FPS separately.

## Static layers

Copy [canvas-layers.js](../canvas-layers.js) or install the skill assets with `--layers`. Cache stable content and composite it on every frame.

```js
import { createCanvasPool, createLayer } from '../../lib/canvas-layers.js'

const pool = createCanvasPool({ maxCanvases: 4, maxPixels: 480 * 352 * 3 })
const grid = createLayer({ width: 480, height: 352, pool })
const paint = ctx => drawDial(ctx) // Draw the dial without changing app state
grid.prewarm('dark', paint).catch(console.error) // Optional warm-up before showing the page
loop.start((ctx, dt, seconds) => {
  grid.draw(ctx, 'dark', paint)
  drawHand(ctx, seconds)
})
// On unload call loop.destroy() before pool.destroy()
```

- `draw(ctx, key, paint)` compares keys with `Object.is` and keeps one revision. Change keys or call `invalidate()` when data, color, scale or labels change. Paint synchronously at the layer origin, with balanced state and no side effects. Missing support, capacity limits or failed copies can fall back to direct painting and return `false`. Application errors propagate.
- `prewarm(key, paint)` queues work serially and yields after drawing before attempting a bitmap. Its promise returns `true` for a retained canvas or bitmap and `false` if canceled or unavailable. Pending reads keep their surface until completion. Stale results are closed. Prewarm outside the draw callback.
- A pool defaults to eight entries and 675,840 pixels including idle canvases and retained bitmaps. It reuses matching sizes. Bitmap conversion can temporarily increase memory. Inject `createCanvas(w,h)`, `toBitmap(canvas)` or `deferMs` (default 6). Layers and pools expose `getStats()` and `destroy()`. Destroy shared pools when their final owner unloads.

## Early submission

`adaptivePresent: true` gives the draw callback an optional fifth argument when a previous frame is queued. Try it after projection or between drawing phases. It defaults to off. On RG 2, early submission alone reduced display FPS by 6.31% for 4,096 lines in the [device comparison](../reports/versions.md).

```js
loop.start((ctx, dt, seconds, frameId, presentPrevious) => {
  const paths = project(seconds)
  presentPrevious?.()
  drawBackground(ctx, paths)
  presentPrevious?.()
  drawForeground(ctx, paths)
})
```

`presentPrevious?.()` returns `true` only after successful submission. The argument is absent for the first frame, direct draws and an empty queue. Boost can skip an early attempt based on observed copy time and continue preparing the current frame. Otherwise it submits after drawing. There is at most one submission per frame. The callback expires when the draw ends.

A previous frame’s `onSubmit` can run before the active draw returns. Keep resources needed by that draw alive. `getStats().earlySubmits` counts early submissions. `waitMs` is a delay estimate and does not block the script.

## Stroke stability

Enable `checkStrokes: true` to repeat strokes on a temporary 16 × 16 canvas at first buffer allocation. This test does not read the screen. Inspect `getStats().strokeStatus`.

- `stable` means three samples agreed for this probe.
- `unstable` selects direct drawing with `fallback:'unstable-strokes'`. For pixel-sensitive scenes, bypass static caches as well.
- `unavailable` continues normal capability checks. `skipped` means the probe was disabled or buffering was never attempted.

The probe defaults to off. For exact thin edges prefer a single direct surface and check fixed poses with external screenshots. Repeated reads can affect the host’s drawing behavior.

## Line batches

Copy [canvas-lines.js](../canvas-lines.js) and optionally [canvas-trace.ts](../canvas-trace.ts) for Ink compiler acceleration, or use the skill installer with `--lines`.

```js
import { createLineBatch } from '../../lib/canvas-lines.js'

let batch = createLineBatch()
import('../../lib/canvas-trace.ts').then(({ traceSegments }) => {
  batch = createLineBatch({ trace: traceSegments, capacity: 4096 })
}).catch(() => {}) // Keep JS when the compiler is unavailable

// Call inside the synchronous draw callback
function lines(ctx, vertices) {
  ctx.strokeStyle = '#62ff87'
  ctx.lineWidth = 1
  batch.stroke(ctx, vertices)
}
```

`stroke(ctx, points, length)` accepts a numeric array or `Float64Array` with groups of four coordinates (`x1, y1, x2, y2`). Optional `length` counts numbers and must be a multiple of four. `capacity` counts segments. Oversized batches use JS.

Each batch begins one path and strokes it once. Separate different styles, connected polylines and strokes with independent opacity. A custom `trace(ctx, points, length)` only records the path synchronously. Leave stroke and flush to the caller. On a trace exception the helper clears the partial path, retries in JS and disables that adapter. Inspect `fast`, `plain`, `failures` and `enabled` in `batch.getStats()`.
