# Mono3D 四环对照

[English](README.md) · **简体中文**

本页比较直绘与双缓冲。要测输入、静态底图、批量描线与提前提交，请用 [Boost 版本对照工程](versions/README.zh-CN.md)。

同一个 480 × 352 页面轮流使用 `doubleBuffer: false`（A，rAF 中直绘）与 `doubleBuffer: true`（B，提交上一帧并将新一帧计算放到后续任务）。比较的是这两套完整调度方式，未单独拆分任务调度与离屏复制的影响。没有额外限帧，动画按经过秒数推进。

| 标记 | 每帧工作量 |
| --- | --- |
| lines96 | 4 环，每环 24 段，原生 Canvas 描边 |
| lines384 | 同一轨迹，每环 96 段 |
| mesh1536 | 1,536 个三角形，Wasm 1× 采样，复制 RGBA 到 ImageData |
| mesh6144 | 6,144 个三角形，同一像素输出路径 |

这些负载来自 [AIUI Mono3D 的 a95d2ad](https://github.com/EasonZhu1997/AIUI-Mono3D/tree/a95d2ad5d56d5a3ceb6889b009bc357aca6fb715)。[原始文件](mono3d) 包含两个绘制入口、三个库文件、Wasm 和 [MIT 许可](mono3d/LICENSE)，逐字节原样保留。[校验清单](mono3d.sha256) 可离线检查。接入与计时由本项目提供，未使用上游测试页的固定 30 Hz 调度器，也未采用上游报告的成绩。

[两版 Ink 的画面核对与可复现的固定姿势测试](../reports/inklab.zh-CN.md)

## 跑一轮

```sh
npm run bench
aix check dist/bench
aix pack dist/bench -o dist/bench.aix
```

1. 用自己的 AIUI 调试环境打开 `dist/bench`，确认出现 Canvas Lab 和 ABBA。等待时可以滑动或按上下键切换方向。轻点或按 Enter 开始。
2. 每种负载按 ABBA 顺序运行四段，每段 12 秒，整轮约 3 分 20 秒。保持前台，切到后台会中止。结束后再轻点会按 BAAB 复测，负载顺序同时反转。页面末组的 FPS 只统计应用提交。
3. 如需记录系统合成时序，在轻点前先开下面的采集器。两轮分别保存。用命令行看到第一轮结束后再开始第二轮。关闭其他采样工具、投屏和录屏。

```sh
python3 benchmarks/capture.py --serial "$SERIAL" --out dist/abba.json
python3 benchmarks/capture.py --serial "$SERIAL" --out dist/baab.json
```

采集器需要 Python 3.10+、ADB、已授权的目标设备和 Android 12+ 的 Perfetto FrameTimeline 数据源。限定目标宿主 `com.rokid.os.sprite.assistserver`。程序只读取 Ink 基准标记和合成时序，不负责安装或点击。它把跟踪保留在内存中，输出只有测试组合与相对间隔。设备不支持、时钟漂移、切屏、缺帧段、路径回退或进程更换都会让本轮无效。

如设备没有可用的 FrameTimeline 记录，采集器支持在两轮都添加 `--source layer`。这条路径按当前前台窗口匹配唯一的 SurfaceFlinger 图层，轮询 `--latency`，按 [Android FrameTracker 的列顺序](https://android.googlesource.com/platform/frameworks/native/%2B/master/services/surfaceflinger/FrameTracker.cpp)取第二列实际呈现时间，排除零值和未完成的时间戳，再去重。窗口更换或环形记录失去重叠时判为无效。采集查询本身可能带来开销。两种采集源的结果分开比较。

### 不同 Android 时钟

部分系统在 FrameTimeline 用 [Perfetto clock ID](https://perfetto.dev/docs/reference/trace-packet-proto) 3（MONOTONIC），另一些用 6（BOOTTIME）。记录器对 6 读取同一条跟踪内成对的 ClockSnapshot，用 BOOTTIME 减去两钟偏移中位数，再对齐单调时钟的日志窗口。缺少配对、同一轮的偏移波动超过 1 ms、混合时钟或图层不唯一时会拒绝结果。不要把两个时钟的原始纳秒直接相减。

当系统没有可用的合成或呈现记录，可在两轮都使用 `--source swap`。以 `dumpsys gfxinfo … framestats` 的 SwapBuffers 时刻测量窗口交换，轮询时核对相邻历史有重叠。这反映窗口提交节奏，不可用作实际显示帧率。导出的 `source` 分别为 `timeline`、`layer` 或 `swap`，比较工具拒绝混用。

## 读数据

每段结束后才发送应用时间戳。在部分设备上，同一任务连续输出多条长日志会遇到整条缺失。当前测试页每批最多 144 个时间戳，批间留出约 22 ms。发送在段间完成。采集器核对每批编号、起始位置、总条数和末帧时间。出现 `Missing app samples` 时应重跑整轮，不把应用和系统的计数互相补齐。

每段取开始后 [2, 10) 秒，保留应用与系统各自的相邻时间差。`appGapsUs` 单位为微秒。`appFrames` 是该窗口内应用间隔数量，`appNs` 是这些间隔的总纳秒数。`gapsNs` 在默认模式下为主缓冲图层关联的实际 DisplayFrame 完成时间间隔。按令牌去重，丢弃的缓冲不会增加帧数。不同阶段之间不跨段连线。

应用先后提交的帧数和系统完成合成的帧数可能不同。录制文件时间戳和肉眼看到的更新也各有含义。用 [FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) 复核显示完成时刻。在每个设备上分别看结果。

```sh
node scripts/compare.mjs dist/abba.json dist/baab.json
```

在模拟器中可执行 [InkLab 场景](../tests/inklab/mono3d.mjs)。将它复制到生成目录下的 `e2e/scenarios/` 后，运行 `inklab-e2e dist/bench --scenario mono3d --scenario-timeout 290000 --no-video`。模拟器截图用于验收画面与顺序，不能替代眼镜性能数据。

## 在眼镜上核对固定画面

在性能测试之外单独运行。用 `npm run poses` 生成测试页，打开生成的 `dist/poses` 工程，让它保持在第一张四环图。确认设备空闲，运行以下命令。

```sh
python3 -B benchmarks/poses.py --serial "$SERIAL" --advance --out dist/poses-rg.json
```

`--advance` 会发送 63 次 Enter。首次确认页面标记后额外等待 6.2 秒，避开系统启动提示。每个姿势依次跑直绘和双缓冲，等页面提交第三帧并暂停后再用 ADB 读取整屏 PNG。脚本检查窗口、日志标记与顺序，计算 SHA-256，仅保存每对图片的摘要。全程保持测试页在前台，避免通知和遮挡。32 个直绘样本和 32 个双缓冲样本各自都须互不重复。PNG 不同可能来自系统浮层或编码，需再检查实际像素。图片相同只能验证给定姿势的系统截图，不涉及镜片或运动时延。
