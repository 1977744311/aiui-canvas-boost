# AIUI Canvas Boost

**Rokid AIUI 的通用 Canvas 2D 加速库。** 用原生 Canvas 就能接入，无需渲染引擎。画进度环、游戏精灵、实时波形或 3D 投影，都可以共用一套帧调度和双缓冲机制。

一个 [JS 文件](canvas-boost.js)，零运行时依赖，[MIT 开源](LICENSE)。本地运行，无需账号或网络。

[整体架构](#整体架构) · [快速接入](#快速接入) · [接口文档](docs/api.md) · [交互示例](examples/demo) · [真机实测](#真机实测) · [AI Skill](skills/aiui-canvas-boost)

## 整体架构

用 `start(draw)` 注册绘制函数，在每次回调中用传入的 `ctx` **同步画完一整帧**。Canvas Boost 负责清屏、调度和提交。开启双缓冲后，画布线程处理上一帧时，脚本可以在另一张画布上准备下一帧。

![2D 动画、游戏、实时图表和 3D 场景共用 Canvas 2D 绘制回调。AIUI Canvas Boost 负责帧调度、双缓冲和输入优先，向 Rokid AIUI 运行时提交画面。](docs/architecture.svg)

## 快速接入

把 [canvas-boost.js](canvas-boost.js) 和 [LICENSE](LICENSE) 放入应用的 `lib/`。在页面放一个 `<canvas id="scene" width="480" height="352"/>`。下面只用原生 `fillRect` 画一排起伏的柱子。接入已有页面时，替换这张画布原来的刷新循环，保留其他生命周期逻辑。

```js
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
```

`dt` 是帧间隔，`seconds` 是累计运行时间，单位都是秒。回调内无需再开定时器或调用 `flush()`。处理输入后调用 `requestImmediate()`，下一次绘制会丢掉排队的旧帧并直接上屏。

[可独立运行的交互示例](examples/demo/pages/index/index.ink) 用原生 Canvas 2D 的椭圆和线段画出旋转圆环。轻点或按 Enter 即可切换直绘和双缓冲。

<img src="docs/demo.png" width="480" alt="线框圆环动画，右上角显示双缓冲，轻点切换直绘">

*示例在 InkLab 中的画面。左下角显示页面提交速率，眼镜实际显示速率需要单独测量。*

### 复用已有的绘制代码

把上面的柱形动画换成自己的绘制函数即可。双缓冲会轮换两张画布，每次都要使用回调传入的 `ctx`。如果绘制器绑定了上下文，可以[按 `ctx` 分别缓存](benchmarks/scenes.js)。

| 场景 | 在 `draw` 中做什么 |
| --- | --- |
| 2D 动画 | 根据 `seconds` 计算位置，画出这一帧的图形或粒子 |
| 游戏 | 读取当前游戏状态，依次画背景、精灵和计分板 |
| 实时图表 | 从数据缓冲区取出当前时间窗的采样点，重画整条波形 |
| 3D 场景 | 用 Canvas 2D 画投影后的线段，或用 `putImageData` 写入软件渲染的像素 |

《出招吧！》的开源引擎 [AIUI Chuzhao3D](https://github.com/1977744311/aiui-chuzhao3d) 提供了[飞机绘制示例](https://github.com/1977744311/aiui-chuzhao3d/blob/main/examples/aiui/pages/index/index.ink)。其他引擎也可按同一接口适配，前提是能把整帧画到传入的 Canvas 2D 上下文。仅输出到 WebGL 的绘制器无法直接接入。

## 什么时候值得用

- **优先试双缓冲**。适合连续整帧重绘、Canvas 命令密集，且脚本准备和画布绘制都有明显开销的场景。运行时缺少离屏画布能力时，库会自动回退到直绘。
- **保留直绘对照**。交互优先、增量笔迹、低频刷新或逐像素软件渲染。额外复制也可能更慢。可设 `doubleBuffer: false` 比较同一场景。
- **代价**。连续双缓冲多一帧流水线延迟。两张 480 × 352 RGBA 画布的像素约占 1.29 MiB，另有宿主和快照开销。先测目标设备上的显示帧率与操作延迟。

## 真机实测

表中为 Android 系统合成 FPS。**整版优化**比较原版与优化测试版，包含多项改动，无法单独归因于 Boost。**交帧对照**固定绘制内容，比较直绘与双缓冲。点击项目名可查看完整报告。

| 项目与场景 | 对比范围 | 一代 RG | 二代 RG |
| --- | --- | ---: | ---: |
| [整活派对](reports/apps.md) · 17 款游戏，全彩稳定期 | 整版优化 | 23.25 → **59.32** | 19.89 → **59.59** |
| [整活派对](reports/apps.md) · 全彩 24 项，含切页和加载 | 整版优化 | 23.06 → **58.68** | 19.29 → **59.34** |
| [看穿](reports/apps.md#看穿的机械结构线稿) · 首页和 50 个机构 | 整版优化 | 18.69 → **55.40** | 18.24 → **57.30** |
| [看穿](reports/apps.md#看穿的机械结构线稿) · 汽车差速器完整播放 | 整版优化 | 13.49 → **44.91** | 14.12 → **47.70** |
| [出招吧！](reports/history.md) · 双人对战 | 整版优化 | 17.11 → **42.37** | — |
| [出招吧！](reports/history.md) · 首页轮播 | 交帧对照 | 27.10 → **47.45** | — |
| [Mono3D](reports/mono3d.md) · 四环动画，Canvas 96 段 | 交帧对照 | 29.93 → **58.95** | 29.82 → **59.66** |
| [Mono3D](reports/mono3d.md) · 四环动画，Wasm 6,144 面 | 交帧对照 | 13.76 → **16.57** | 18.50 → **22.27** |

《整活派对》使用 Boost 本地适配版，《看穿》自行实现了双缓冲队列，《出招吧！》记录的是早期实现。Mono3D 使用本库，仅切换 `doubleBuffer`。

[应用数据 CSV](reports/data/apps.csv) · [逐组复算](reports/results.md) · [真机画面核对](reports/mono3d.md#真机画面是否相同) · [InkLab 核对](reports/inklab.md) · [复测工程](benchmarks/README.md)

## 使用 Skill

仓库内的 [aiui-canvas-boost](skills/aiui-canvas-boost/SKILL.md) 包含库副本、安装脚本和验收方法。可将 `skills/aiui-canvas-boost` 整个目录放进项目的 `.agents/skills/`，或使用 Skills CLI。

```sh
npx skills add 1977744311/aiui-canvas-boost --skill aiui-canvas-boost
```

可以这样开始。

> 使用 $aiui-canvas-boost 检查当前 AIUI 页面的绘制循环，保留已有交互，加入可切换的双缓冲。在同一场景对比画面、输入和帧率。

## 本地开发

Node.js 22+，核心测试与数据复算无需安装 npm 依赖。

```sh
npm test
npm run check
npm run report
python3 -B tests/capture_test.py  # 可选，检查 Android 采集器
npm run demo      # 生成 dist/demo
npm run bench     # 生成 dist/bench，含四环对照
npm run poses     # 固定姿势截图对照
npm run pixels    # 连续读回诊断
```

生成命令使用新目录，可指定路径，如 `npm run bench -- ./my-bench`。若已装 AIX CLI，可用 `aix check dist/demo` 和 `aix pack dist/demo -o dist/demo.aix` 验证应用。

## 许可

[MIT](LICENSE)。独立社区项目。对照程序使用 [AIUI Mono3D](https://github.com/EasonZhu1997/AIUI-Mono3D) 的少量原始文件，保留其 [MIT 许可](benchmarks/mono3d/LICENSE)。库和 Skill 不依赖这些文件。
