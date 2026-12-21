# 接入 Canvas 2D

[English](api.md) · **简体中文**

[首页](../README.zh-CN.md) · [整体架构](../README.zh-CN.md#整体架构) · [完整页面](../examples/demo/pages/index/index.ink) · [源代码](../canvas-boost.js)

## 接口

`createRenderer(options)` 在已有页面画布上建立一个渲染循环。先在 `onReady` 里通过 [wx.createCanvasContext](https://open.rokid.com/aiui/tutorials/interface/draw-on-canvas?lang=en-US&version=0.21.0) 拿到 2D 上下文。一个页面上下文只交给一个循环管理。

| 参数 | 行为 |
| --- | --- |
| `context` | 必填。已挂载的 2D 上下文，须支持 `flush()` |
| `width`、`height` | 必填。正整数，和 Canvas 实际像素尺寸一致 |
| `doubleBuffer` | 默认 `true`。设为 `false` 使用直绘 |
| `fps` | 可选上限，1 到 240，默认跟随显示回调。延迟时跳过错过的时间点 |
| `onSubmit(nowMs, frameId)` | 页面提交返回后调用。可配对保存元数据，不能当作系统呈现时间 |
| `host` | 可选适配器。提供 `now()` 毫秒时钟、定时器与取消、rAF 与取消、`createCanvas(w, h)`。测试中可用可控时钟 |

| 方法 | 行为 |
| --- | --- |
| `start(draw)` | 每实例一次。`draw(ctx, dt, seconds, frameId, presentPrevious)` 按整帧同步绘制。第一帧 `dt=0`，编号从 1 开始。第五个参数只在开启提前提交且有排队帧时提供 |
| `requestImmediate()` | 运行中使下一次绘制跳过限帧和队列，合并同一间隔的多次请求 |
| `pause()` | 取消待执行任务，丢弃尚未提交给页面的画面。默认保留离屏画布，可通过 `releaseOnPause` 释放 |
| `resume()` | 恢复暂停的实例。第一帧 `dt=0`，`seconds` 排除暂停时长 |
| `getStats()` | 返回当前实例的数据快照 |
| `destroy()` | 停止任务并释放对页面画布、回调和缓冲区的引用。重建页面或改尺寸时创建新实例 |

## 一帧在哪个时刻显示

1. 双缓冲第一次绘制只向 A 录入命令。
2. 下次显示回调提交 A 的命令，并安排一个紧随的任务。
3. 脚本在 B 录入新命令，然后取 A 的快照贴到页面并提交。下轮对调 A 和 B。
4. 同时最多一个待绘任务、一张待交付画面。收到紧急输入后不再把旧画面盖到新输入上。可在 `start` 后立即调用 `requestImmediate()` 直绘首帧。

两张缓冲轮流使用，因此 **不能缓存第一次传入的 ctx 给后面的帧**。对绑定上下文的绘制器，按 `ctx` 建立缓存，随渲染器释放。示例见 [Mono3D 四环](../benchmarks/app/pages/index/index.ink)。

- 每帧开始时库重置变换、透明度和合成方式，清空画布并开启新路径。回调有一层 `save/restore` 保护。应用自行配平额外的 `save/restore`，显式设置依赖的样式。避免依赖跨帧像素、剪裁和路径。
- 应用负责游戏状态、物理步长、质量策略与资源加载。回调不能异步，不要在里面启新循环或 `flush`。绘制或提交回调抛出异常时循环暂停。切换场景时可暂停再恢复，避免旧画面进入新场景。
- `frameId` 是绘制编号。双缓冲的 `onSubmit` 收到的是上一张画面的编号。截图、回放、音效和状态同步需要按编号关联。高频像素读回可能改变渲染后端，应和性能采样分开做。

## 读懂诊断数据

`getStats()` 提供 `state`（idle/running/paused/destroyed）、`mode`（direct/buffered）、`scheduler`（raf/timer）、`fallback`、`drawn`、`submitted`、`pending`、`discarded`、`lastSubmitMs` 和 `submitFps`。速率按至少 1 秒的提交时间窗更新，起步时为 0。暂停重置窗口。累计计数保留。`mode` 是配置实际可用的常规路径，单次紧急直绘不改变它。

没有可用 rAF 时改用定时器。无法分配两个离屏上下文、缺少贴图接口或提交失败时回退直绘，`fallback` 给出原因。贴图失败时可能跳过该批画面，避免重跑含业务副作用的绘制。缓冲路径回退的结果不能归入双缓冲测试。

## 如何判断是否值得保留

相同内容、相同画质、相同时钟，交换测试顺序。按动画采样时刻核对手势响应、画面和隐藏后恢复。应用提交次数、系统合成帧和视频编码帧分别记录。CPU 已被软件光栅化占满或原本已接近显示上限时，多一次快照和贴图可能降低速度。参见 [四环复测步骤](../benchmarks/README.zh-CN.md)。

## 输入、资源与统计

下列 `createRenderer` 选项均可省略。原有 `start(draw)` 用法不变。

| 选项 | 行为 |
| --- | --- |
| `update(nowMs, dt, seconds)` | 同步更新状态，在选画布之前执行。发生切屏时可在此调用 `requestImmediate()`，本次就直绘新状态。暂停或销毁会取消本轮。 |
| `refillAfterInput` | 默认关闭。双缓冲的输入直绘丢掉旧帧后，如果时间允许，在下一次刷新前额外执行一次更新与绘制，只备帧。适用于按真实时间推进的动画。 |
| `releaseOnPause` | 默认关闭。暂停时放开两张离屏画布，恢复时重新分配。应用也要释放自己缓存的上下文。 |
| `profile` | 默认关闭。开启后 `getStats().profile` 按阶段返回最近 120 次的样本数、均值、P95 与最大值（毫秒）。建议低频查询。 |

`update` 和 `draw` 的时间增量单位是秒。请勿按调用次数计分、推进物理步长或重复消费输入。限帧保留目标时间线，允许少量早到的刷新回调，长停顿后不补画。创建或填充快照失败后，当前实例会尝试用 `drawImage` 贴同一帧。两种方式都失败才回退直绘。

`getStats().blit` 返回 `pattern`、`drawImage` 或 `null`，`fallbackCount` 记录贴图路径降级和双缓冲停用次数。性能采样分为 `update`、`draw`、`blit`、`flush` 和 `submitGap`。最后一项是页面提交间隔，暂停时断开。各阶段的 `samples`、`meanMs`、`p95Ms`、`maxMs` 均为脚本侧测量，不能推断显示帧率。

## 可选静态图层

按需复制 [canvas-layers.js](../canvas-layers.js)，或给 Skill 安装命令追加 `--layers`。将不变的像素画进独立图层，依然在每次回调里合成完整画面。

```js
import { createCanvasPool, createLayer } from '../../lib/canvas-layers.js'

const pool = createCanvasPool({ maxCanvases: 4, maxPixels: 480 * 352 * 3 })
const grid = createLayer({ width: 480, height: 352, pool })
const paint = ctx => drawDial(ctx) // 只画表盘，不改变应用状态
grid.prewarm('dark', paint).catch(console.error) // 可选，适合在进入页面前调用
loop.start((ctx, dt, seconds) => {
  grid.draw(ctx, 'dark', paint)
  drawHand(ctx, seconds)
})
// 页面卸载时先 loop.destroy()，再 pool.destroy()
```

- `draw(ctx, key, paint)` 按 `Object.is` 比较当前键，相同则复用。仅保留最近一版。颜色、文字、缩放或数据改变时换键，或调用 `invalidate()`。回调在图层原点绘制，保持同步、无副作用、自己配平绘图状态。缺少能力、容量不足或贴图失败时可直接调用原画法，返回 `false`。应用异常照常抛出。
- `prewarm(key, paint)` 排队异步准备，逐项执行，绘制后让出脚本再尝试转位图。返回 Promise，成功保留画布或位图为 `true`，取消或不可用为 `false`。已发起的读取完成前不回收画布，过期结果会关闭。不要在绘制回调里等待。
- 池默认最多 8 项、合计 675,840 像素（含空闲画布和常驻位图），按尺寸复用。位图转换过程可能短暂占用额外内存。可传 `createCanvas(w,h)`、`toBitmap(canvas)`、`deferMs`（默认 6）。图层可单独 `destroy()`，共用池由应用在卸载时 `destroy()`。图层和池均可调用 `getStats()` 查看命中、构建或占用情况。

## 提交上一帧

默认关闭。开启 `adaptivePresent: true` 后，如果上一帧已就绪，`draw` 会收到第五个参数。可以在本帧的几个自然分界点尝试提交，例如投影结束后、描线之前。[两代眼镜实测](../reports/versions.zh-CN.md)中，单独开启后，二代 4,096 段描线场景的合成 FPS 下降了 6.31%。建议先对照默认路径的系统合成 FPS 和慢帧，再决定是否保留。

```js
loop.start((ctx, dt, seconds, frameId, presentPrevious) => {
  const paths = project(seconds)
  presentPrevious?.()
  drawBackground(ctx, paths)
  presentPrevious?.()
  drawForeground(ctx, paths)
})
```

只有成功提交才返回 `true`。首次、直绘和没有排队画面时，第五个参数为空。快照变慢时库会根据已观察到的贴图耗时，跳过过早的尝试，继续准备当前帧。没有提前提交时沿用绘制结束后提交的路径。每帧至多提交一次，回调结束后保留的函数失效。不要在这里自行调用 `flush()`。

提前提交可能在本次 `draw` 返回前触发上一帧的 `onSubmit`。按传入的帧号归属截图、计数等操作。不要在 `onSubmit` 中释放仍在绘制中用到的应用资源。`getStats()` 的 `earlySubmits` 统计提前提交次数，`waitMs` 是当前估计的推迟量，不会额外等待或阻塞线程。

## 细线稳定性

`checkStrokes: true` 在首次分配双缓冲时用临时 16 × 16 画布重复描线和读回，不读屏幕。通过 `getStats().strokeStatus` 查看结果。

- `stable` 表示三次样本相同，只覆盖这组笔画。
- `unstable` 表示读回有变化，库以 `fallback: 'unstable-strokes'` 退回直绘。对像素敏感的应用还应跳过可选静态缓存，用原画法画底图。
- `unavailable` 表示宿主不能完成探测，继续做常规画布能力检查。`skipped` 表示未请求探测或未尝试双缓冲。

这个选项默认关闭。若不允许细线边缘随宿主改变，优先用同一画布直接绘制，配合固定姿势的外部截图验证。反复读回会影响部分宿主的绘制行为。

## 批量线段

按需复制 [canvas-lines.js](../canvas-lines.js)。需要 Ink 编译器加速时同时复制 [canvas-trace.ts](../canvas-trace.ts)，或给 Skill 安装命令追加 `--lines`。

```js
import { createLineBatch } from '../../lib/canvas-lines.js'

let batch = createLineBatch()
import('../../lib/canvas-trace.ts').then(({ traceSegments }) => {
  batch = createLineBatch({ trace: traceSegments, capacity: 4096 })
}).catch(() => {}) // 缺少编译器时沿用 JS

// 在同步绘制回调内调用
function lines(ctx, vertices) {
  ctx.strokeStyle = '#62ff87'
  ctx.lineWidth = 1
  batch.stroke(ctx, vertices)
}
```

`stroke(ctx, points, length)` 接受数值数组或 `Float64Array`，每四项为独立线段的起点与终点坐标。可选的 `length` 是有效数值个数，必须是 4 的倍数。`capacity` 按线段数计算，超出时本批走 JS。每批单独开始路径并调用一次 `stroke()`。不同样式、折线连接或需要分别叠加透明度的笔画不要合并。自定义 `trace(ctx, points, length)` 只能同步录入路径，不能提交或描边。抛错时会清掉半条路径，改用 JS 并停用该适配器。用 `batch.getStats()` 核对 `fast`、`plain`、`failures` 和 `enabled`。
