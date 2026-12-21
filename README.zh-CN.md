# AIUI Canvas Boost

[English](README.md) · **简体中文**

**面向 Rokid AIUI 眼镜的通用 Canvas 2D 加速库。** 你在回调中画完一整帧，Canvas Boost 负责清屏、调度和提交。2D 动画、游戏、实时图表和 3D 投影都能接入。

[快速接入](#快速接入) · [接口文档](docs/api.zh-CN.md) · [交互示例](#体验示例) · [真机实测](#真机实测) · [使用 Skill](#使用-skill) · [更新日志](CHANGELOG.md)

## 整体架构

![2D 动画、互动游戏、实时图表和 3D 场景共用 Canvas 2D 绘制回调。AIUI Canvas Boost 负责帧调度、双缓冲和输入优先，向 Rokid AIUI 运行时提交画面。](docs/architecture.svg)

画布线程处理上一帧时，脚本可以在另一张画布上准备下一帧。[v0.4.0 核心库](canvas-boost.js)只有一个 JS 文件，零运行时依赖，离线可用。[静态图层](canvas-layers.js)和[批量描线](canvas-lines.js)按需引入。

## 快速接入

把 [canvas-boost.js](canvas-boost.js) 和 [LICENSE](LICENSE) 放进应用的 `lib/`。将以下完整页面保存为 `pages/index/index.ink`，就能看到一排起伏的柱子。

```html
<script def>{}</script>
<script setup>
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
</script>
<page>
  <canvas id="scene" class="scene" width="480" height="352"/>
</page>
<style>
.scene { width:480px; height:352px; }
</style>
```

`dt` 是帧间隔，`seconds` 是累计运行时间，单位都是秒。每帧使用回调传入的 `ctx` 同步画完。接入已有页面时合并生命周期处理，替换该画布原来的刷新循环，交给 Boost 调用 `flush()`。处理轻点后调用 `requestImmediate()`，下次绘制会丢掉排队的旧帧并直接上屏。

### 复用已有的绘制代码

把柱形动画换成自己的绘制函数。绘制器如果绑定了画布，可[按上下文分别缓存](benchmarks/scenes.js)。[AIUI Chuzhao3D](https://github.com/1977744311/aiui-chuzhao3d/blob/main/README.zh-CN.md) 提供了[飞机绘制示例](https://github.com/1977744311/aiui-chuzhao3d/blob/main/examples/aiui/pages/index/index.ink)。其他引擎只要能在传入的 Canvas 2D 上画完一整帧，也可以接入。

### 体验示例

直接在 AIUI Studio 打开 [examples/demo](examples/demo)，或用 Node.js 22+ 执行 `npm run demo -- dist/demo-en --lang=en` 生成英文版。轻点或按 Enter 切换直绘和双缓冲。[页面源码](examples/demo/pages/index/index.ink)

<img src="docs/demo.png" width="480" alt="InkLab 中的线框圆环动画，右上角显示双缓冲状态，轻点切换直绘">

*InkLab 预览。左下角显示应用提交速率，下表使用 Android 系统合成帧率。*

## 什么时候值得用

- **优先试双缓冲**。适合连续整帧重绘、脚本准备和画布绘制都有明显开销的场景。运行时缺少离屏画布能力时会自动回退到直绘。
- **保留直绘对照**。增量笔迹、低频刷新、操作延迟敏感或软件渲染后大块写入像素时，用 `doubleBuffer: false` 比较实际效果。
- **留出延迟和内存预算**。双缓冲多一帧流水线延迟。两张 480 × 352 RGBA 画布的像素约占 1.29 MiB，另有快照和宿主开销。

## 真机实测

表中为两代 RG 眼镜的系统合成 FPS。[版本对照](reports/versions.zh-CN.md)在两边都开双缓冲，按场景启用新版功能。[Mono3D 交帧对照](reports/mono3d.zh-CN.md)只切换 `doubleBuffer`。

| 项目与场景 | 对比范围 | 一代 RG | 二代 RG |
| --- | --- | ---: | ---: |
| [Boost](reports/versions.zh-CN.md) · 2,048 格静态底图 | v0.1.0 → v0.4.0 | 40.50 → **59.57** | 42.48 → **59.64** |
| [Boost](reports/versions.zh-CN.md) · 底图与 4,096 段动态线条 | v0.1.0 → v0.4.0 | 22.93 → **35.07** | 26.21 → **42.06** |
| [Boost](reports/versions.zh-CN.md) · 4,096 段提前提交 | v0.1.0 → v0.4.0 | 38.73 → **38.99** | 40.07 → **37.54** |
| [Mono3D](reports/mono3d.zh-CN.md) · 四环动画，Canvas 96 段 | 交帧对照 | 29.93 → **58.95** | 29.82 → **59.66** |
| [Mono3D](reports/mono3d.zh-CN.md) · 四环动画，Wasm 6,144 面 | 交帧对照 | 13.76 → **16.57** | 18.50 → **22.27** |

缓存复杂底图的收益最明显。二代单独提前提交 4,096 段描线时，合成 FPS 下降 **6.31%**，该选项默认关闭。每 250 ms 请求一次直绘时，升级到 v0.2.0 后两代的 P95 帧间隔都从约 50 ms 降至约 33 ms。

<details>
<summary>查看应用实测和各自的改动范围</summary>

整版优化包含多项改动，无法单独归因于 Boost。《整活派对》使用本地适配版，《看穿》自行实现双缓冲队列，《出招吧！》记录的是早期实现。

| 项目与场景 | 对比范围 | 一代 RG | 二代 RG |
| --- | --- | ---: | ---: |
| [整活派对](reports/apps.zh-CN.md) · 17 款游戏，全彩稳定期 | 整版优化 | 23.25 → **59.32** | 19.89 → **59.59** |
| [整活派对](reports/apps.zh-CN.md) · 全彩 24 项，含切页和加载 | 整版优化 | 23.06 → **58.68** | 19.29 → **59.34** |
| [看穿](reports/apps.zh-CN.md#看穿的机械结构线稿) · 首页和 50 个机构 | 整版优化 | 18.69 → **55.40** | 18.24 → **57.30** |
| [看穿](reports/apps.zh-CN.md#看穿的机械结构线稿) · 汽车差速器完整播放 | 整版优化 | 13.49 → **44.91** | 14.12 → **47.70** |
| [出招吧！](reports/history.zh-CN.md) · 双人对战 | 整版优化 | 17.11 → **42.37** | — |
| [出招吧！](reports/history.zh-CN.md) · 首页轮播 | 交帧对照 | 27.10 → **47.45** | — |

[应用数据 CSV](reports/data/apps.csv) · [逐组复算](reports/results.zh-CN.md)

</details>

[真机画面核对](reports/mono3d.zh-CN.md#真机画面是否相同) · [InkLab 核对](reports/inklab.zh-CN.md) · [复测工程](benchmarks/README.zh-CN.md)

## 使用 Skill

```sh
npx skills add 1977744311/aiui-canvas-boost --skill aiui-canvas-boost
```

可以对 [Skill](skills/aiui-canvas-boost/SKILL.zh-CN.md) 说「使用 $aiui-canvas-boost 检查当前 AIUI 页面的绘制循环，保留已有交互，加入可切换的双缓冲。在同一场景对比画面、输入和帧率。」

## 本地开发

使用 Node.js 22+，无需安装 npm 依赖。运行 `npm test` 和 `npm run check` 验证。可选用 `python3 -B tests/capture_test.py` 检查 Android 采集器。

| 用途 | npm 脚本 |
| --- | --- |
| 生成新 AIUI 工程 | `demo`、`bench`、`pixels`、`poses`、`versions` |
| 复算公开数据 | `report`、`report:versions` |

这些脚本默认输出中文。需要英文时，在 npm 参数分隔符后加 `--lang=en`，例如 `npm run report -- --lang=en`。工程生成与真机采集命令见 [Mono3D 对照](benchmarks/README.zh-CN.md)和[版本对照](benchmarks/versions/README.zh-CN.md)。

## 许可

[MIT](LICENSE)。独立社区项目。对照程序使用 [AIUI Mono3D](https://github.com/EasonZhu1997/AIUI-Mono3D) 的少量原始文件，保留其 [MIT 许可](benchmarks/mono3d/LICENSE)。库和 Skill 不依赖这些文件。
