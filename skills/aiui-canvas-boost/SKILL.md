---
name: aiui-canvas-boost
description: Integrate or evaluate AIUI Canvas Boost in Rokid AIUI .ink pages. Use for Canvas 2D frame scheduling, double buffering, dropped frames, input latency, and direct versus buffered comparisons on Rokid glasses. 适合 AIUI 游戏、动画、3D 场景的画布提速与真机对照。
---

# AIUI Canvas Boost

**English** · [简体中文](SKILL.zh-CN.md)

Use the bundled ES module for continuous, complete frames. Preserve the user's rendering, timebase, input semantics and page lifecycle.

1. Locate the mounted Canvas, actual pixel dimensions, frame owner, clock, dirty checks, and every `flush`, readback and cancellation site. Check whether the app already has a queue. For a review request, report findings without edits.
2. Choose direct drawing for sparse updates, incremental brush strokes or frames depending on prior pixels. A second canvas does not preserve the last frame. Estimate the extra two RGBA surfaces at `8 × width × height` bytes plus host overhead. For CPU-bound Wasm or large `putImageData` copies, measure before recommending buffering.
3. When integration is requested, use `node <skill-dir>/scripts/install.mjs <app-root>/lib`. It copies the library and license, refuses to overwrite different files, and does not edit the page. If the app has a different version, compare it before changing the import. See [integration](references/integration.md) for the API and lifecycle.
4. Give one owner control of scheduling and the final page flush. Remove the old visual loop for this canvas, keep gameplay/physics and network clocks independent, and draw into the callback's current context. Retain a switch for `doubleBuffer: false`. Use `requestImmediate()` for discrete input that must invalidate the queued picture. For a scene switch, discard the old queue before a new scene can be displayed.
5. Verify using [the measurement protocol](references/measurement.md). Compare equivalent output, check re-entry and rapid input. Report device, runtime, workload, both rates and unverified boundaries. If slower, prefer direct for that workload. Do not infer display FPS from submission counters.

The skill does not require Studio access, a service, a specific 3D engine, or uploads. Keep project credentials, AIX bundles, system traces, and raw device identifiers out of shared reports.

The default install remains a single JS module plus MIT notice. For repeated static artwork use `--layers` and for independent same-style line segments use `--lines`. See [optional features](references/integration.md) for opt-in scheduling, diagnostics and fallback rules. Compare identical content and test the actual selected path.
