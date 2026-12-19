<script def>{"navigationBarTitleText":"Canvas Lab"}</script>
<script setup>
import wx from 'wx'
import wasm from '../../mono3d/assets/mono3d.wasm'
import { createOrbit } from '../../mono3d/examples/orbit.js'
import { tubeOrbit } from '../../mono3d/examples/tubes.js'
import { createRenderer } from '../../canvas-boost.js'

const W = 480, H = 352, DURATION = 12000
const SCENES = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
const clock = () => performance.now()

function makeScene(name, orbit) {
  const painters = new Map()
  return (ctx, dt, seconds) => {
    let paint = painters.get(ctx)
    if (!paint) {
      if (name === 'lines96' || name === 'lines384') {
        paint = tubeOrbit(ctx, name === 'lines96' ? 24 : 96)
      } else {
        const image = ctx.createImageData(W, H)
        const out = new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength)
        paint = (t, yaw) => {
          orbit.draw(t, name === 'mesh1536', yaw)
          out.set(orbit.pixels)
          ctx.putImageData(image, 0, 0)
        }
      }
      painters.set(ctx, paint)
    }
    paint(seconds, .05 * Math.sin(1.4 * seconds))
  }
}

export default {
  data: { title: 'Canvas Lab', note: '正在准备四环场景' },
  onReady() {
    this.screen = wx.createCanvasContext('lab')
    this.order = 'ABBA'
    this.results = []
    wasm.arrayBuffer().then(bytes => createOrbit(bytes)).then(orbit => {
      if (this.closed) return
      this.orbit = orbit
      this.idle()
    }).catch(() => {
      if (!this.closed) this.fail('wasm')
    })
  },
  idle() {
    this.setData({title: 'Canvas Lab   /   ' + this.order, note: '轻点开始   ·   滑动换序   ·   约 3 分 20 秒'})
    console.info('CB_READY ' + this.order)
  },
  begin() {
    if (!this.orbit || this.running || this.hidden) return
    this.running = true
    this.results = []
    this.plan = []
    const cases = this.order === 'ABBA' ? SCENES : [...SCENES].reverse()
    for (const scene of cases) {
      for (const letter of this.order) this.plan.push([scene, letter === 'A' ? 'direct' : 'buffered'])
    }
    this.setData({ title: '即将开始   /   ' + this.order, note: '请保持前台，结束后轻点可再测' })
    console.info('CB_BEGIN ' + this.order)
    this.timer = setTimeout(() => this.stage(0), 3000)
  },
  stage(i) {
    if (!this.running) return
    if (i === this.plan.length) {
      this.running = false
      console.info('CB_DONE ' + this.order)
      this.order = this.order === 'ABBA' ? 'BAAB' : 'ABBA'
      const summary = this.results.slice(-4).map(n => n.toFixed(1)).join(' / ')
      this.setData({ title: '完成 16 段   ·   下轮 ' + this.order, note: '末组提交 FPS   ' + summary })
      return
    }
    const [scene, mode] = this.plan[i]
    this.setData({title: (i+1) + ' / 16   ·   ' + scene, note: mode === 'direct' ? 'A    直绘' : 'B    双缓冲'})
    const draw = makeScene(scene, this.orbit)
    const times = []
    const r = createRenderer({
      context: this.screen, width: W, height: H, doubleBuffer: mode === 'buffered',
      onSubmit: (now, id) => {
        times.push(Math.round(1000 * (now - start)))
        if (now - start < DURATION) return
        const stats = r.getStats()
        r.destroy()
        if (stats.fallback || stats.mode !== mode || stats.scheduler !== 'raf' ||
            id !== times.length || stats.discarded) return this.fail('path')
        console.info('CB_END ' + i + ' ' + times.length)
        // No logging, readback or HUD changes inside a measurement window.
        for (let k = 0; k < times.length; k += 80) {
          console.info('CB_US ' + JSON.stringify([i, k, times.slice(k, k + 80)]))
        }
        this.results.push(1e6 * (times.length-1)/(times[times.length-1]-times[0]))
        this.timer = setTimeout(() => this.stage(i+1), 140)
      }
    })
    this.renderer = r
    const start = clock()
    console.info('CB_START ' + [i, scene, mode].join(' '))
    r.start(draw)
  },
  fail(code) {
    clearTimeout(this.timer)
    this.renderer?.destroy()
    this.running = false
    console.info('CB_ABORT ' + code)
    this.setData({title:'本轮无效', note:code === 'hidden' ? '已切到后台，轻点重测' : '请检查运行时与日志'})
  },
  onKeyUp(e) {
    if (e.code === 'Enter') {
      e.preventDefault()
      if (!e.repeat) this.begin()
    } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault()
      if (!e.repeat && !this.running && this.orbit) {
        this.order = this.order === 'ABBA' ? 'BAAB' : 'ABBA'
        this.idle()
      }
    }
  },
  onShow() { this.hidden = false },
  onHide() {
    this.hidden = true
    if (this.running) this.fail('hidden')
  },
  onUnload() {
    this.closed = true
    this.running = false
    clearTimeout(this.timer)
    this.renderer?.destroy()
    this.renderer = this.orbit = this.screen = null
  }
}
</script>
<page>
  <view class="body" bindtap="begin">
    <canvas class="stage" id="lab" width="480" height="352"/>
    <text class="label top">{{title}}</text>
    <text class="label bottom">{{note}}</text>
  </view>
</page>
<style>
.body,.stage { width:480px; height:352px; background-color:#000; }
.body { position:relative; }
.label { position:absolute; left:0; width:480px; text-align:center; color:#62ff87; }
.top { top:12px; font-size:22px; }
.bottom { bottom:14px; font-size:19px; }
</style>
