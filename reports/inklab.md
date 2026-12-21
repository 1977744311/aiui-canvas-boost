# Mono3D verification in InkLab

**English** · [简体中文](inklab.zh-CN.md) · [On-device testing](mono3d.md)

The 2026-12-20 runs used identical geometry, camera poses and inputs in two Ink Web runtimes. Simulator results describe behavior and images. Measure display rates on glasses separately.

| Runtime | Demo switch | Four-ring ABBA | External pose captures | First readback | Repeat readback |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Ink 0.21.1](data/ink-0.21.1.json) | 9 steps | 16/16 segments | 32/32 match | 25/32 match | 32/32 match |
| [Ink 0.22.0](data/ink-0.22.0.json) | 9 steps | 16/16 segments | 32/32 match | 25/32 match | 32/32 match |

The 52-step ring scenario switches the order and then runs ABBA. InkLab supplied scripted input and external captures. There were no external network requests. The simulator did not measure optical behavior or system compositor timing.

| Canvas · 96 segments | Wasm · 6,144 triangles |
| --- | --- |
| ![Line rings](../docs/lines96.png) | ![Mesh rings](../docs/mesh6144.png) |

The images show two representations of the [Mono3D ring example](../benchmarks/mono3d/LICENSE) at 2.8 seconds in Ink 0.21.1. Compare each representation only against itself in the other mode.

## Why keep two pixel checks?

- **External screenshots.** Four workloads at 0, 0.37, 1, 2.8, 4.25, 6, 8.3 and 10.5 seconds. Each case starts a fresh instance, repeats the same pose and pauses after the third submission without in-app reads. All 32 pairs of whole PNG hashes matched per runtime, and all direct poses were distinct.
- **Continuous reads.** Each path draws the same sequence twice. `onSubmit` reads the entire RGBA canvas for the submitted frame ID. Seven pairs differed on the first pass, totaling 56,764 pixel positions. The differences occurred on frames 1, 3 and 4 of the 96-segment case and the first four frames at 384 segments. Wasm cases and repeated poses matched. Startup order, canvas reuse and capture timing also differ between these methods.

Each row below ran in a separate page on both runtimes. A is direct and B is buffered. Run each side twice and compare corresponding passes.

| Read order | First pairs | First differing pixels | Repeated pairs |
| --- | ---: | ---: | ---: |
| AA · Direct → direct | 30/32 | 11,210 | 32/32 |
| AB · Direct → buffered | 25/32 | 56,764 | 32/32 |
| BA · Buffered → direct | 24/32 | 67,852 | 32/32 |
| BB · Buffered → buffered | 31/32 | 122 | 32/32 |

The same path also differed on the first pass. Differences were confined to line scenes. This suggests sensitivity to readback conditions and leaves backend switching unresolved. Recording and analysis tools should keep a direct comparison. Measure timing separately from readback.

## Reproduce

Use Node.js 22+, InkLab and a locally installed runtime. Choose fresh directories and add scenarios only to test copies. Run again with `lane=npm-ink-0.21.1` for the other runtime.

```sh
lane=npm-ink-0.22.0
for pair in demo:switch bench:mono3d poses:poses pixels:pixels; do
  appName=${pair%:*}
  scenario=${pair#*:}
  app="dist/$lane-$appName"
  node scripts/prepare.mjs "$appName" "$app" --lang=en || exit 1
  mkdir -p "$app/e2e/scenarios"
  cp "tests/inklab/$scenario.mjs" "$app/e2e/scenarios/"
  inklab-e2e "$app" --runtime "$lane" --scenario "$scenario" \
    --scenario-timeout 290000 --report-dir "dist/$lane-$scenario-report" --no-video --llm off || exit 1
done
node scripts/simulation.mjs "dist/$lane-switch-report" "dist/$lane-mono3d-report" \
  "dist/$lane-poses-report" "dist/$lane-pixels-report"
```

For `pixels`, completing both passes means the readings were recorded. Inspect `first`, `repeat` and `differentPixels`. Check `poses.pairs` within the same run because PNG encoders can differ across machines.

Use separate generated projects for the remaining AA, BA and BB controls.

```sh
for order in AA BA BB; do
  dir="dist/$lane-pixels-$order"
  node scripts/prepare.mjs pixels "$dir" "$order" --lang=en || exit 1
  mkdir -p "$dir/e2e/scenarios"
  cp tests/inklab/pixels.mjs "$dir/e2e/scenarios/"
  inklab-e2e "$dir" --runtime "$lane" --scenario pixels --report-dir "$dir-report" --no-video --llm off || exit 1
done
node scripts/simulation.mjs "dist/$lane-switch-report" "dist/$lane-mono3d-report" \
  "dist/$lane-poses-report" "dist/$lane-pixels-report" \
  "dist/$lane-pixels-AA-report" "dist/$lane-pixels-BA-report" "dist/$lane-pixels-BB-report"
```
