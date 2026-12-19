<script def>{"navigationBarTitleText":"Canvas Boost"}</script>
<script setup>
import wx from 'wx'
import { createRenderer } from '../../canvas-boost.js'

const tau = 2 * Math.PI
const colors = Array.from({ length: 16 }, (_, i) => 'rgb(44,' + (46 + i * 13) + ',103)')

function label(c, x, y, text, size, color, align = 'left') {
  c.fillStyle = color
  c.font = size + 'px sans-serif'
  c.textAlign = align
  c.fillText(text, x, y)
}

// A wire torus. Every position depends on elapsed time, not the frame count.
function scope(c, t) {
  c.lineWidth = 1
  c.strokeStyle = '#15512b'
  c.beginPath()
  for (let k = 0; k < 60; k++) {
    const a = k * tau / 60
    const r = k % 5 === 0 ? 99 : 104
    c.moveTo(240 + Math.cos(a) * r, 165 + Math.sin(a) * r)
    c.lineTo(240 + Math.cos(a) * 107, 165 + Math.sin(a) * 107)
  }
  c.stroke()
  const turn = t * 0.54
  for (let i = 0; i < 84; i++) {
    const a = tau * i / 84 + turn
    const phase = 3 * a - 2.5 * turn
    const r = 72 + 13 * Math.sin(phase)
    c.beginPath()
    c.ellipse(240 + Math.cos(a) * r, 165 + Math.sin(a) * r * .84,
      36 + 6 * Math.cos(phase), 13 + 7 * Math.sin(phase), a + .72 * Math.sin(2 * a + turn), 0, tau)
    c.strokeStyle = colors[Math.round(7.5 + 7.5 * Math.cos(phase + .45))]
    c.lineWidth = 1.35
    c.stroke()
  }
  c.fillStyle = '#70ff92'
  c.beginPath()
  c.arc(240 + 107 * Math.cos(turn), 165 + 107 * Math.sin(turn), 3.5, 0, tau)
  c.fill()
}

export default {
  onReady() {
    this.screen = wx.createCanvasContext('stage')
    this.buffered = true
    if (!this.hidden) this.mount()
  },
  mount() {
    this.renderer?.destroy()
    const r = createRenderer({ context: this.screen, width: 480, height: 352,
      doubleBuffer: this.buffered })
    this.renderer = r
    r.start((ctx, dt) => {
      this.t = (this.t || 0) + dt
      scope(ctx, this.t)
      const s = r.getStats()
      const mode = s.fallback ? '直绘 · 回退' : s.mode === 'buffered' ? '双缓冲' : '直绘'
      label(ctx, 22, 38, 'CANVAS BOOST', 21, '#62ff87')
      label(ctx, 458, 38, mode, 22, '#62ff87', 'right')
      label(ctx, 22, 317, '提交 ' + (s.submitFps ? s.submitFps.toFixed(1) : '···') + ' FPS', 21, '#62ff87')
      label(ctx, 458, 317, '轻点切换', 20, '#44d273', 'right')
    })
    r.requestImmediate()
  },
  toggle() {
    if (!this.screen || this.hidden) return
    this.buffered = !this.buffered
    this.mount()
  },
  onKeyUp(e) {
    if (e.code === 'Enter') {
      e.preventDefault()
      if (!e.repeat) this.toggle()
    }
  },
  onShow() {
    this.hidden = false
    if (this.renderer) this.renderer.resume()
    else if (this.screen) this.mount()
  },
  onHide() {
    this.hidden = true
    this.renderer?.pause()
  },
  onUnload() {
    this.renderer?.destroy()
    this.renderer = this.screen = null
  }
}
</script>
<page>
  <view class="body" bindtap="toggle">
    <canvas class="stage" id="stage" width="480" height="352"/>
  </view>
</page>
<style>
.body,.stage { width:480px; height:352px; background-color:#000; }
</style>
