<script def>{"navigationBarTitleText":"Canvas Pixels"}</script>
<script setup>
import wx from 'wx'
import wasm from '../../mono3d/assets/mono3d.wasm'
import { createOrbit } from '../../mono3d/examples/orbit.js'
import { createRenderer } from '../../canvas-boost.js'
import { makeScene } from '../../scenes.js'

const scenes = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
const times = [0, .37, 1, 2.8, 4.25, 6, 8.3, 10.5]

export default {
  onReady() {
    this.screen = wx.createCanvasContext('lab')
    this.index = 0
    wasm.arrayBuffer().then(bytes => createOrbit(bytes)).then(orbit => {
      this.orbit = orbit
      if (!this.hidden) this.display()
    }).catch(() => console.error('CB_STILL_FAILED'))
  },
  display() {
    if (!this.orbit || this.hidden) return
    this.loop?.destroy()
    const i = this.index
    const offset = Math.floor(i / 2) % times.length
    const sample = times[offset]
    const scene = scenes[Math.floor(i / (2 * times.length))]
    const paint = makeScene(scene, this.orbit)
    const buffered = i % 2 === 1
    this.ready = false
    const loop = this.loop = createRenderer({
      context: this.screen, width: 480, height: 352, doubleBuffer: buffered,
      onSubmit: (now, id) => {
        if (id !== 3) return
        const stats = loop.getStats()
        loop.pause()
        if (stats.fallback || stats.mode !== (buffered ? 'buffered' : 'direct')) {
          console.error('CB_STILL_FAILED')
          return
        }
        this.ready = true
        console.info('CB_STILL ' + [i, scene, stats.mode, sample].join(' '))
      }
    })
    loop.start(ctx => paint(ctx, 0, sample))
  },
  onKeyUp(event) {
    if (event.code === 'Enter') {
      event.preventDefault()
      if (!event.repeat && this.ready) {
        this.index = (this.index + 1) % (2 * scenes.length * times.length)
        this.display()
      }
    }
  },
  onShow() { this.hidden = false; if (this.orbit) this.display() },
  onHide() { this.hidden = true; this.loop?.destroy() },
  onUnload() { this.onHide(); this.orbit = null }
}
</script>
<page>
  <canvas id="lab" class="stage" width="480" height="352"/>
</page>
<style>
.stage { width:480px; height:352px; background-color:#000; }
</style>
