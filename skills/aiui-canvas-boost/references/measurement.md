# Direct versus buffered

**English** · [简体中文](measurement.zh-CN.md)

- Run the project's page checks and package checks. In InkLab verify that the page boots, draws, handles a tap, pauses on hide, and resumes without doubled callbacks. Check for unexpected outbound calls. Simulator results establish functionality in that runtime.
- Freeze camera, geometry, quality, animation time, display mode and input trace. Compare matching frame IDs at multiple poses. In buffered mode the first normal frame warms the queue. Do pixel readback in a separate run, as repeated readback can change the backend.
- On the same glasses, alternate direct and buffered (A–B–B–A, then B–A–A–B). Keep warm-up and measurement durations identical. Note interruptions, thermal state, recording and whether each mode actually ran. A silent fallback invalidates a buffered result.
- Report page submissions separately from distinct completed display frames. Count only the measured app layer, retain stalls, and deduplicate display tokens. Use total intervals divided by total seconds, p95 frame time, and the rate of the slowest ceil(N/100) intervals. Do not infer optical latency.
- Validate tap-to-update and hide/resume transitions outside the timed run. Without a target device, label the result simulator-only. The [public benchmark](https://github.com/1977744311/aiui-canvas-boost/tree/main/benchmarks) includes a reproducible workload.
