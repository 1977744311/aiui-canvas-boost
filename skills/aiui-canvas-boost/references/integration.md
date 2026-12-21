# Page integration

**English** · [简体中文](integration.zh-CN.md)

Adapt paths and dimensions. `width` and `height` must equal the canvas pixel attributes. Load resources before starting the loop.

```js
import wx from 'wx'
import { createRenderer } from '../../lib/canvas-boost.js'

export default {
  onReady() {
    this.loop = createRenderer({
      context: wx.createCanvasContext('scene'),
      width: 480, height: 352, doubleBuffer: true
    })
    this.loop.start((ctx, dt, seconds, frameId) => {
      // Redraw the whole scene and HUD synchronously on ctx.
      this.paint(ctx, seconds)
    })
    if (this.hidden) this.loop.pause()
  },
  onShow() { this.hidden = false; this.loop?.resume() },
  onHide() { this.hidden = true; this.loop?.pause() },
  onUnload() { this.loop?.destroy(); this.loop = null }
}
```

- Merge existing handlers. `start` is once per instance. `pause` discards queued pixels. `resume` keeps elapsed seconds, excludes hidden time and gives `dt = 0` on the first frame back. Destroy before changing the mounted target or its pixel dimensions.
- Pass `fps` only for an explicit cap (1–240). By default the renderer follows display callbacks. A timer is the fallback when rAF is absent. Inspect `getStats()` for `mode`, `scheduler`, `fallback`, `drawn`, `submitted`, `discarded`, `pending`, `submitFps` and `lastSubmitMs`.
- The loop clears its target each frame. No extra rAF, timer or `ctx.flush()` inside paint. Balance saves and restores. Do not close over a fixed context. Cache context-bound drawers per target, for example `Map<ctx, drawer>` for Mono3D. Release them with the renderer.
- Call `requestImmediate()` after applying a tap or other discrete input. The next scheduled draw bypasses the rate cap and queue. Repeated calls coalesce. Paused loops stay paused.
- Optional `onSubmit(nowMs, frameId)` runs after a page flush. Buffered mode submits the previous frame, so match application metadata by ID. Keep recording or readback in direct mode unless its frame identity is verified.
- See the [source and runnable example](https://github.com/1977744311/aiui-canvas-boost).

## Input and timing (0.2+)

Use synchronous `update(nowMs, dt, seconds)` for state changes detected before choosing the canvas. Call `requestImmediate()` there on scene changes. Only opt into `refillAfterInput` when an extra update and draw with real elapsed time are safe. For `releaseOnPause`, release application-side context caches too. Enable `profile` to sample phase costs and page submission gaps with `getStats().profile`. Keep profiling disabled in comparative runs unless both sides use the same instrumentation.

Pass `--layers` to install `canvas-layers.js` for explicit static content. Use `createLayer({width,height,pool})`, draw a pure synchronous background with `layer.draw(ctx,key,paint)`, and draw dynamic items on top. Change keys on data, size, style or theme changes. Prewarm outside the draw callback. Destroy layers and shared pools on unload.

For 0.4+, `adaptivePresent: true` supplies an optional fifth synchronous draw argument. Call `presentPrevious?.()` after expensive preparation and before recording more commands. It can invoke onSubmit for the previous ID during draw. Never retain it or release resources still used by draw. Use `checkStrokes: true` for fine-line content. If `strokeStatus` is unstable, keep the direct path and skip static pixel caches too. Add `--lines` to install the separate line batch helper and optional Ink compiler adapter. Use only for independent, same-style segments that can share a single stroke. Verify the fast path using the batch statistics.
