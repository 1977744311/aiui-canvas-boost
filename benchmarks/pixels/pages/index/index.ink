<script def>{"navigationBarTitleText":"Canvas Pixels"}</script>
<script setup>
import wx from 'wx'
import wasm from '../../mono3d/assets/mono3d.wasm'
import { createOrbit } from '../../mono3d/examples/orbit.js'
import { createRenderer } from '../../canvas-boost.js'
import { makeScene } from '../../scenes.js'

const order = 'AB'
const scenes = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
const slots = [0, .37, 1, 2.8, 4.25, 6, 8.3, 10.5]

const samples = slots.concat(slots)

export default {
  data: { label: 'Canvas Pixels' },
  onReady() {
    this.screen = wx.createCanvasContext('lab')
    wasm.arrayBuffer().then(bytes => createOrbit(bytes)).then(orbit => {
      this.orbit = orbit
      this.pairs = 0
      this.total = 0
      this.cold = 0
      this.probe(0, false)
    }).catch(() => this.fail('init'))
  },
  fail(msg) {
    this.loop?.destroy()
    if (this.stopped) return
    this.setData({label: '检查失败 · ' + msg})
    console.info('CB_PIXEL_FAIL ' + msg)
  },
  probe(index, second) {
    if (this.stopped) return
    if (index === scenes.length) {
      this.frames = null
      this.setData({label: '首轮 ' + this.cold + ' px   ·   重复 ' + this.total + ' px'})
      console.info('CB_PIXEL_DONE ' + [this.pairs, this.cold, this.total, order].join(' '))
      return
    }
    if (!second) this.frames = []
    const buffered = order[second ? 1 : 0] === 'B'
    const paint = makeScene(scenes[index], this.orbit)
    const loop = this.loop = createRenderer({
      context: this.screen, width: 480, height: 352, doubleBuffer: buffered,
      onSubmit: (now, id) => {
        const s = loop.getStats()
        if (s.fallback || s.mode !== (buffered ? 'buffered' : 'direct')) return this.fail('path')
        const image = this.screen.getImageData(0, 0, 480, 352)
        const pixels = new Uint32Array(image.data.buffer, image.data.byteOffset, 480 * 352)
        if (!second) this.frames.push(pixels.slice())
        else {
          const expected = this.frames[id-1]
          let lit = 0, changed = 0
          for (let k = 0; k < pixels.length; k++) {
            if (pixels[k] & 0x00ffffff) lit++
            if (pixels[k] !== expected[k]) changed++
          }
          if (lit < 1000) return this.fail('empty')
          this.pairs++
          if (id <= slots.length) this.cold += changed
          else this.total += changed
          console.info('CB_PIXEL ' + [scenes[index], id, lit, changed].join(' '))
        }
        if (id === samples.length) {
          loop.destroy()
          this.timer = setTimeout(() => this.probe(index + (second ? 1 : 0), !second), 50)
        }
      }
    })
    // Buffered submission lags by one draw. The final extra sample is discarded.
    loop.start((ctx, dt, t, id) => paint(ctx, 0, samples[(id-1) % samples.length]))
  },
  onHide() {
    this.stopped = true
    clearTimeout(this.timer)
    this.loop?.destroy()
    this.frames = null
  },
  onUnload() { this.onHide() }
}
</script>
<page>
  <view class="body">
    <canvas class="stage" id="lab" width="480" height="352"/>
    <text class="label">{{label}}</text>
  </view>
</page>
<style>
.body,.stage { width:480px; height:352px; background-color:#000; }
.body { position:relative; }
.label { position:absolute; left:0; top:10px; width:480px; text-align:center; color:#62ff87; font-size:22px; }
</style>
