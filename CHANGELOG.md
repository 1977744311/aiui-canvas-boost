# Changelog · 更新日志

[English README](README.md) · [简体中文](README.zh-CN.md) · [Tags · 版本标签](https://github.com/1977744311/aiui-canvas-boost/tags)

## Unreleased · 未发布

- English and Simplified Chinese guides, architecture diagrams, AIUI examples and reports. The renderer is unchanged.
- 文档、架构图、AIUI 示例与实测报告支持中英文。渲染库保持不变。

## [0.4.0](https://github.com/1977744311/aiui-canvas-boost/tree/v0.4.0) · 2026-12-21

- Add optional early submission, a stroke consistency probe and line batches with an Ink compiler adapter. [RG 1 and 2 results](reports/versions.md)
- 新增可选的提前提交、细线稳定性探测和支持 Ink 编译器的批量描线。[两代 RG 对照](reports/versions.zh-CN.md)

## [0.3.0](https://github.com/1977744311/aiui-canvas-boost/tree/v0.3.0) · 2026-12-21

- Cache static layers in a bounded canvas pool and prewarm them before use.
- 支持静态图层缓存、限制画布池容量和提前预热。

## [0.2.0](https://github.com/1977744311/aiui-canvas-boost/tree/v0.2.0) · 2026-12-21

- Update state before drawing, refill after input, release buffers on pause and inspect stage timings.
- 支持绘制前更新、输入后备帧、暂停释放缓冲和分阶段计时。

## [0.1.0](https://github.com/1977744311/aiui-canvas-boost/tree/v0.1.0) · 2026-12-20

- First single-file scheduler with double buffering, direct fallback, the integration skill and [Mono3D comparisons](reports/mono3d.md).
- 首次开源单文件调度库、双缓冲、直绘回退、接入 Skill 和 [Mono3D 对照](reports/mono3d.zh-CN.md)。
