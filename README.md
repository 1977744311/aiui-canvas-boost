# AIUI Canvas Boost

**Rokid AIUI 的通用 Canvas 2D 加速库。** 用原生 Canvas 就能接入，无需渲染引擎。画进度环、游戏精灵、实时波形或 3D 投影，都可以共用一套帧调度和双缓冲机制。

一个 [JS 文件](canvas-boost.js)，零运行时依赖，[MIT 开源](LICENSE)。本地运行，无需账号或网络。

[整体架构](#整体架构) · [快速接入](#快速接入) · [接口文档](docs/api.md) · [交互示例](examples/demo) · [AI Skill](skills/aiui-canvas-boost) · [真机实测](#实测与复核) · [复测工程](benchmarks) · [画面核对](reports/inklab.md)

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

## 实测与复核

我们选用 [Mono3D 四环动画](reports/mono3d.md) 作为测试用例，分别测量原生 Canvas 线段和 Wasm 网格。每组固定绘制内容，只切换交帧方式。两代 RG 各一副，各跑 32 段。表中是这组负载的 **Android 系统合成 FPS**，每格为直绘 → 双缓冲。其他应用的收益需在目标设备上实测。

| 工作负载 | 一代 RG | 二代 RG | 一代增幅 | 二代增幅 |
|---|---:|---:|---:|---:|
| Canvas 96 段 | 29.93 → **58.95** | 29.82 → **59.66** | +96.96% | +100.03% |
| Canvas 384 段 | 10.55 → 15.96 | 13.17 → 24.00 | +51.24% | +82.17% |
| Wasm 1,536 面 | 16.59 → 19.89 | 23.66 → 28.98 | +19.86% | +22.45% |
| Wasm 6,144 面 | 13.76 → 16.57 | 18.50 → 22.27 | +20.41% | +20.43% |

在这组实验里，96 段线条的帧率接近翻倍。Wasm 网格提升约两成，两档在两代设备上都没有达到平均 30 FPS。一代两轮网格绝对速度波动较大。请同时看[逐段结果与慢帧](reports/results.md)、[测试方法和限制](reports/mono3d.md)。

### 游戏内的早期实现

最初的调度方法来自《出招吧！》。下表是游戏内实现的历史 RG 真机记录。对战数据包含多项优化。

| 对照 | 起点显示 FPS | 改动后显示 FPS | 范围 |
|---|---:|---:|---|
| 旧首页，同一新版 3D、全彩高画质 | 27.10 | 47.45 | rAF 直绘 → rAF 与双缓冲 |
| 双人对战，自动画质 | 17.11 | 42.37 | 整版更新，含场景、截图与选招优化 |

[方法、限制与间隔数据](reports/history.md) · [逐组复算](reports/results.md) · [在自己的眼镜上用 Mono3D 比较两种路径](benchmarks/README.md)

### 画面核对

- [固定姿势真机对照](reports/mono3d.md#真机画面是否相同)中，一代 32/32 对整屏 PNG 一致，二代首轮 31/32 对一致。唯一不同的一对在系统提示消失后复拍一致，原始差异仍保留。
- [InkLab 0.21.1 与 0.22.0](reports/inklab.md) 各 32 对外部截图一致。连续在应用内读回像素时，首轮线段有 7 对不同，第二轮全部一致。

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
