# 页面接入

[English](integration.md) · **简体中文** · [测量方法](measurement.zh-CN.md)

按项目调整路径与尺寸。`width` 和 `height` 对应画布像素属性。先加载资源，再启动循环。

```js
import wx from 'wx'
import { createRenderer } from '../../lib/canvas-boost.js'

export default {
  onReady() {
    this.loop = createRenderer({
      context: wx.createCanvasContext('scene'),
      width: 480, height: 352, doubleBuffer: true
    })
    this.loop.start((ctx, dt, seconds, frameId) => {
      // 在当前 ctx 上同步画完整场景和界面。
      this.paint(ctx, seconds)
    })
    if (this.hidden) this.loop.pause()
  },
  onShow() { this.hidden = false; this.loop?.resume() },
  onHide() { this.hidden = true; this.loop?.pause() },
  onUnload() { this.loop?.destroy(); this.loop = null }
}
```

- 合并已有生命周期。每个实例只调用一次 `start`。`pause` 丢弃排队画面，`resume` 排除暂停时间并让恢复首帧的 `dt=0`。改变挂载目标或像素尺寸前先销毁实例。
- 默认跟随显示回调，缺少 rAF 时使用定时器。仅需要限帧时传 `fps`（1–240）。通过 `getStats()` 查看 `mode`、`scheduler`、`fallback`、`drawn`、`submitted`、`discarded`、`pending`、`submitFps`、`lastSubmitMs`。
- 库会清屏和提交。回调中不另开定时器或 rAF，不调用 `flush()`。配平画布状态，使用当帧传入的上下文。Mono3D 等绑定上下文的绘制器应按 `ctx` 分别缓存，并随实例释放。
- 处理轻点等离散输入后调用 `requestImmediate()`。下次调度会跳过限帧和队列，多次请求合并。暂停的循环不会自动恢复。
- `onSubmit(nowMs, frameId)` 在页面提交返回后触发。双缓冲通常提交上一帧，元数据按编号关联。录制或读回时，无法确认帧号则优先直绘。

## 可选功能

- 用同步 `update(nowMs, dt, seconds)` 在选画布前更新状态。切屏时可以在这里请求直绘。仅当真实时间驱动、允许额外更新和绘制时才开启 `refillAfterInput`。使用 `releaseOnPause` 时同步释放应用缓存的上下文。
- `profile: true` 开启阶段计时。读取 `getStats().profile`。做对照时两边使用相同的采样设置。
- 安装 `--layers` 后用 `createLayer({width,height,pool})` 和 `layer.draw(ctx,key,paint)` 缓存静态内容。`paint` 是同步、无副作用的绘制函数。数据、尺寸、主题或样式变化时换键。回调外预热，卸载时销毁图层和共享池。
- `adaptivePresent: true` 在有上一帧可提交时提供第五个参数。在耗时准备结束后调用 `presentPrevious?.()`。它可能在绘制期间触发上一帧的 `onSubmit`。回调结束后不保留这个函数，绘制仍在使用的资源不能提前释放。
- 对细线开启 `checkStrokes: true`。若 `strokeStatus` 为 `unstable`，保留直绘并跳过静态缓存。`--lines` 安装线段批处理和 Ink 编译器适配器。只合并可共享一次描边的同样式独立线段，检查是否命中加速路径。

[完整接口](https://github.com/1977744311/aiui-canvas-boost/blob/main/docs/api.zh-CN.md) · [可运行示例](https://github.com/1977744311/aiui-canvas-boost/blob/main/README.zh-CN.md#快速接入)
