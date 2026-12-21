# AIUI Canvas Boost

[English](SKILL.md) · **简体中文**

用于 Rokid AIUI 页面的 Canvas 2D 调度、双缓冲接入与效果评估。安装和调用时使用同一个 `aiui-canvas-boost` Skill。项目的画面、时间基准、操作和生命周期都应保留。

1. 先确认已挂载的画布、实际像素尺寸、循环负责人、时钟、按需重绘条件、`flush`、读回和取消位置。检查是否已经有提交队列。只要求评估时，给出结论即可。
2. 连续整帧绘制可试双缓冲。低频更新、增量笔迹或依赖上一帧像素的页面优先直绘。两张离屏画布的 RGBA 像素约占 `8 × width × height` 字节，另有宿主开销。Wasm 计算密集或频繁大块 `putImageData` 时先测量。
3. 接入时执行 `node <skill-dir>/scripts/install.mjs <app-root>/lib`。它复制库和许可，遇到内容不同的同名文件会停止。已有其他版本时先比较，再调整导入。详见[接入指南](references/integration.zh-CN.md)。
4. 每张画布只保留一个调度与提交入口。保持游戏判定、物理和网络时钟独立。使用回调当帧传入的 `ctx`，保留 `doubleBuffer: false` 对照。关键输入后调用 `requestImmediate()`。切换场景前丢弃旧帧。
5. 按[测量方法](references/measurement.zh-CN.md)核对画面、重新进入和连续输入。报告设备、运行时、负载、提交与显示帧率及尚未验证的范围。双缓冲更慢时优先直绘。

默认只安装单个 JS 模块和 MIT 许可。静态底图可加 `--layers`，相同样式的独立线段可加 `--lines`。确认实测时确实走了选定的路径。

接入不需要特定 3D 引擎、账号或上传。公开报告中省略凭证、AIX 包、原始系统跟踪及设备标识。
