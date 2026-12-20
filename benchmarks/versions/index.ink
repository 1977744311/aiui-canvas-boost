<script def>{"navigationBarTitleText":"Boost Lab"}</script>
<script setup>
import wx from 'wx'
import { createRenderer } from '../../canvas-boost.js'
import { workload, scenes, stress } from '../../workload.js'

const now = () => performance.now()
export default {
  data: { label: 'Boost Lab' },
  onReady() {
    this.screen = wx.createCanvasContext('lab')
    // Keep the same two offscreen surfaces across the 24 short-lived renderers.
    // In particular, this prevents temporary snapshot exhaustion in InkLab.
    const pair = []
    let slot = 0
    this.benchHost = {
      now, requestAnimationFrame: fn => requestAnimationFrame(fn), cancelAnimationFrame: id => cancelAnimationFrame(id),
      setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: id => clearTimeout(id),
      createCanvas(w,h) {
        slot ^= 1
        if (!pair[slot]) pair[slot] = new Canvas(w,h)
        return pair[slot]
      }
    }
    const probe = createRenderer({ context:this.screen,width:480,height:352,checkStrokes:true })
    probe.start(()=>{})
    console.info('BV_PROBE '+probe.getStats().strokeStatus)
    // Guard only the separate image comparison. Timing must never change paths silently.
    this.guard = probe.getStats().strokeStatus === 'unstable'
    probe.destroy()
    this.order = 'ABBA'
    import('../../canvas-trace.ts').then(m => { this.trace = m.traceSegments }).catch(() => {}).then(() => {
      this.loaded = true
      this.idle()
    })
  },
  idle() {
    this.running = false
    this.setData({label:'Boost Lab · ' + this.order + ' · Enter'})
    console.info('BV_READY ' + this.order + ' ' + (this.trace ? 'compiler' : 'js'))
  },
  cleanup() {
    if (this.timer != null) clearTimeout(this.timer)
    if (this.pulse != null) clearInterval(this.pulse)
    this.timer = this.pulse = null
    this.loop?.destroy()
    this.work?.destroy()
    this.loop = this.work = null
  },
  abort(message) {
    this.cleanup()
    this.running = false
    this.setData({label:'Interrupted'})
    console.info('BV_ABORT ' + message)
  },
  startRun() {
    if (!this.loaded || this.running || this.hidden) return
    if (this.still) return this.pose(this.index + 1)
    this.running = true
    this.setData({label:''})
    this.plan = []
    const list = this.order==='ABBA' ? scenes : [...scenes].reverse()
    for (const name of list) for (const arm of this.order) this.plan.push([name,arm])
    console.info('BV_BEGIN ' + this.order)
    this.timer = setTimeout(()=>this.stage(0),3000)
  },
  stage(i) {
    if (!this.running || this.hidden) return
    if (i === this.plan.length) {
      console.info('BV_DONE ' + this.order)
      this.order = this.order === 'ABBA' ? 'BAAB' : 'ABBA'
      this.idle()
      return
    }
    const [name,arm] = this.plan[i]
    const work = this.work = workload(name,arm,this.trace)
    work.warm().then(ok=>{
      if (this.work !== work) return
      if (!ok) return this.abort('warm')
      let n=0, first=0, last=0, inputs=0, done=false
      const loop = this.loop = work.factory({ ...work.options, host:this.benchHost, context:this.screen, onSubmit:(time,id)=>{
        const us = Math.round((time-start)*1000)
        if (us>=1000000 && us<5000000) {
          if (!n) first=us
          last=us
          n++
        }
        if (us<6000000 || done) return
        done=true
        const s=loop.getStats()
        const row={i,name,arm,version:work.version,stress,n,first,last,inputs,
          mode:s.mode,scheduler:s.scheduler,fallback:s.fallback,early:s.earlySubmits||0,...work.stats()}
        console.info('BV_END ' + JSON.stringify(row))
        this.cleanup()
        this.timer=setTimeout(()=>this.stage(i+1),170)
      }})
      console.info('BV_START ' + [i,name,arm].join(' '))
      const start=now()
      loop.start(work.draw)
      if (name==='input') this.pulse=setInterval(()=>{inputs++;loop.requestImmediate()},stress ? 125 : 250)
    }).catch(e=>this.abort(String(e)))
  },
  pose(i) {
    this.cleanup()
    this.still=true
    this.index=i%24
    this.running=true
    this.setData({label:''})
    const n=this.index, name=scenes[Math.floor(n/4)], arm=n%2 ? 'B':'A'
    const t=n%4<2 ? .37:2.8
    const work=this.work=workload(name,arm,this.trace,this.guard)
    if (this.guard) work.options.doubleBuffer=false
    work.warm().then(ok=>{
      if (work!==this.work) return
      if (!ok) return this.abort('warm')
      const loop=this.loop=work.factory({...work.options,host:this.benchHost,context:this.screen,onSubmit:(_,id)=>{
        if (id!==4) return
        const s=loop.getStats()
        if(s.fallback || s.mode!==(this.guard?'direct':'buffered')) return this.abort('pose '+JSON.stringify(s))
        loop.pause()
        this.running=false
        console.info('BV_STILL '+[n,name,arm,t].join(' '))
      }})
      loop.start((ctx,dt,seconds,id,checkpoint)=>work.draw(ctx,dt,t,id,checkpoint))
    }).catch(e=>this.abort(String(e)))
  },
  onKeyUp(e) {
    if(e.repeat || !this.loaded || this.running) return
    if(e.code==='Enter'){e.preventDefault();this.startRun()}
    if(e.code==='ArrowDown'){e.preventDefault();this.pose(0)}
    if(e.code==='ArrowUp'){e.preventDefault();this.cleanup();this.still=false;this.idle()}
  },
  onShow(){this.hidden=false},
  onHide(){this.hidden=true;this.abort('hidden')},
  onUnload(){this.hidden=true;this.cleanup()}
}
</script>
<page>
  <view class="panel" bindtap="startRun">
    <canvas id="lab" class="stage" width="480" height="352"/>
    <text class="label">{{label}}</text>
  </view>
</page>
<style>
.panel,.stage{width:480px;height:352px;background-color:#000;}
.panel{position:relative}
.label{position:absolute;left:12px;top:94px;color:#65ff9d;font-size:21px}
</style>
