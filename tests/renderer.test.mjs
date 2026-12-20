import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer } from '../canvas-boost.js'

// The screen can only copy the last flushed value. A test will observe
// the wrong frame if recording and presenting ever use the same slot.
function fixture(options = {}) {
  const frames = new Map(), tasks = new Map(), trace = [], contexts = [], seen = []
  let now = 0, next = 0
  const queue = map => fn => { const id = next++; map.set(id, fn); return id }
  const pop = map => {
    const [id, fn] = map.entries().next().value
    map.delete(id)
    return fn
  }
  function context(name) {
    let saved = 0
    const c = {
      name, data: null, value: null,
      save() { saved++ }, restore() { assert.ok(saved-- > 0) },
      clearRect() { c.data = null }, setTransform() {}, beginPath() {},
      createPattern(source) { return { pixel: source.ctx.value } },
      drawImage(source) { c.data = source.ctx.value },
      fillRect() { c.data = c.fillStyle.pixel },
      flush() {
        assert.equal(saved, 0)
        c.value = c.data
        trace.push('flush ' + name + ' ' + c.value)
        if (name === 'screen') seen.push(c.value)
      }
    }
    return c
  }
  const screen = context('screen')
  const host = {
    now: () => now,
    requestAnimationFrame: queue(frames), cancelAnimationFrame: id => frames.delete(id),
    setTimeout: queue(tasks), clearTimeout: id => tasks.delete(id),
    createCanvas(w, h) {
      assert.deepEqual([w, h], [480, 352])
      const ctx = context('AB'[contexts.length])
      contexts.push(ctx)
      return { ctx, getContext: () => ctx }
    }
  }
  Object.assign(host, options.host)
  const r = createRenderer({ width: 480, height: 352, context: screen, ...options, host })
  const times = []
  function draw(c, dt, t, id) {
    trace.push('draw ' + c.name + ' ' + id)
    times.push([dt, t])
    c.data = id
  }
  const tick = (ms = 16, drain = true) => {
    now += ms
    pop(frames)()
    if (drain && tasks.size) pop(tasks)()
  }
  return { r, draw, screen, times, trace, seen, tick, frames, tasks, contexts, pop, host, advance(ms) { now += ms } }
}

test('records into B before showing A and rotates without allocating more canvases', () => {
  const f = fixture()
  f.r.start(f.draw)
  f.tick()
  assert.equal(f.r.getStats().submitted, 0)
  f.tick()
  f.tick()
  assert.deepEqual(f.trace, [
    'draw A 1', 'flush A 1', 'draw B 2', 'flush screen 1',
    'flush B 2', 'draw A 3', 'flush screen 2'
  ])
  for (let i = 0; i < 200; i++) f.tick()
  assert.equal(f.contexts.length, 2)
  assert.equal(f.seen.length, 202)
  assert.equal(f.seen.at(-1), 202)
  assert.equal(f.r.getStats().pending, 1)
  assert.ok(f.r.getStats().submitFps > 60)
})

test('urgent input bypasses fps cap and discards stale pixels, even between RAF and task', () => {
  const f = fixture({ fps: 10 })
  f.r.start(f.draw)
  f.tick()
  f.tick(100, false)
  f.r.requestImmediate()
  f.pop(f.tasks)()
  f.r.requestImmediate()
  f.tick(1)
  f.tick(99)
  f.tick(100)
  assert.deepEqual(f.seen, [2, 3, 4])
  assert.equal(f.r.getStats().discarded, 1)
})

test('only one task is pending, stale callbacks cannot clear a new session', () => {
  const f = fixture()
  f.r.start(f.draw)
  f.tick()
  f.tick(17, false)
  f.tick(17, false)
  assert.equal(f.tasks.size, 1)
  const lateJob = Array.from(f.tasks.values())[0], lateRaf = Array.from(f.frames.values())[0]
  f.r.pause()
  f.r.pause()
  assert.equal(f.frames.size + f.tasks.size, 0)
  f.r.resume()
  f.r.resume()
  f.tick(5000, false)
  lateJob()
  lateRaf()
  assert.equal(f.frames.size, 1)
  assert.equal(f.tasks.size, 1)
  f.pop(f.tasks)()
  f.tick()
  assert.deepEqual(f.seen, [2])
  assert.deepEqual(f.times, [[0, 0], [0, 0], [.016, .016]])
  f.r.destroy()
  f.r.destroy()
  f.r.resume()
  lateRaf()
  assert.equal(f.frames.size + f.tasks.size, 0)
  assert.equal(f.r.getStats().state, 'destroyed')
})

test('direct mode does not allocate and does not catch up after stalls', () => {
  const f = fixture({ doubleBuffer: false, fps: 25 })
  f.r.start(f.draw)
  for (const ms of [10, 10, 10, 10, 10, 10, 900, 10, 10]) f.tick(ms)
  assert.deepEqual(f.seen, [1, 2, 3])
  assert.equal(f.contexts.length, 0)
  assert.equal(f.times[2][0], .91)
  assert.equal(f.r.getStats().mode, 'direct')
})

test('no Canvas, invalid offscreen and aliased contexts fall back to direct', () => {
  for (const make of [() => null, () => ({}), () => ({ getContext: () => ({}) })]) {
    const f = fixture({ host: { createCanvas: make } })
    f.r.start(f.draw)
    f.tick()
    assert.deepEqual(f.seen, [1])
    assert.equal(f.r.getStats().fallback, 'no-offscreen')
  }
  const f = fixture()
  f.host.createCanvas = () => ({ getContext: () => f.screen })
  f.r.start(f.draw)
  f.tick()
  assert.equal(f.r.getStats().fallback, 'shared-context')
})

test('drawImage works when pattern is absent or throws', () => {
  for (const pattern of [null, () => { throw new Error('unsupported') }]) {
    const f = fixture()
    f.screen.createPattern = pattern
    f.r.start(f.draw)
    f.tick(); f.tick()
    assert.deepEqual(f.seen, [1])
    assert.equal(f.r.getStats().mode, 'buffered')
  }
})

test('blit failure switches to direct without calling the application twice', () => {
  const f = fixture()
  f.screen.createPattern = null
  f.screen.drawImage = () => { throw new Error('no copy') }
  f.r.start(f.draw)
  f.tick(); f.tick(); f.tick()
  assert.deepEqual(f.seen, [3])
  assert.equal(f.times.length, 3)
  assert.equal(f.r.getStats().discarded, 2)
  assert.equal(f.r.getStats().fallback, 'blit-failed')
})

test('offscreen submission failure still submits current state directly', () => {
  const f = fixture()
  f.r.start(f.draw)
  f.tick()
  f.contexts[0].flush = () => { throw new Error('no flush') }
  f.tick()
  assert.deepEqual(f.seen, [2])
  assert.equal(f.r.getStats().fallback, 'flush-failed')
})

test('timer fallback can be cancelled, including handle zero', () => {
  const f = fixture({ doubleBuffer: false, host: { requestAnimationFrame: null } })
  f.r.start(f.draw)
  assert.deepEqual([...f.tasks.keys()], [0])
  f.r.pause()
  assert.equal(f.tasks.size, 0)
  f.r.resume()
  f.pop(f.tasks)()
  assert.deepEqual(f.seen, [1])
  f.r.destroy()
  assert.equal(f.tasks.size, 0)
})

test('onSubmit refers to the flushed frame and may stop the loop', () => {
  const seen = []
  const f = fixture({ onSubmit(time, id) {
    seen.push([time, id, f.screen.value])
    f.r.destroy()
  } })
  f.r.start(f.draw)
  f.tick(); f.tick()
  assert.deepEqual(seen, [[32, 1, 1]])
  assert.equal(f.frames.size + f.tasks.size, 0)
})

test('exceptions stop the loop, and pausing mid-draw does not commit a stale frame', () => {
  const f = fixture()
  f.r.start(() => { throw new Error('own failure') })
  assert.throws(() => f.tick(), /own failure/)
  assert.equal(f.frames.size + f.tasks.size, 0)
  const p = fixture()
  p.r.start(() => p.r.pause())
  p.tick()
  assert.equal(p.r.getStats().pending, 0)
  assert.equal(p.frames.size + p.tasks.size, 0)
})

test('validates misuse instead of silently drawing into the wrong page', () => {
  assert.throws(() => createRenderer(), /mounted/)
  for (const fps of [NaN, -1, 0, 241, '30']) assert.throws(() => fixture({ fps }), /FPS/)
  assert.throws(() => fixture({ width: 0 }), /dimensions/)
  const f = fixture()
  f.r.start(f.draw)
  assert.throws(() => f.r.start(f.draw), /once/)
  f.r.pause()
  f.r.destroy()
})

test('update can replace a queued frame before target selection or stop the renderer', () => {
  let updates = 0
  const f = fixture({ update(now, dt, t) {
    assert.equal(now, 16 * ++updates)
    if (updates === 3) f.r.requestImmediate()
    if (updates === 4) f.r.destroy()
  } })
  f.r.start(f.draw)
  for (let i = 0; i < 4; i++) f.tick()
  assert.deepEqual(f.seen, [1, 3])
  assert.equal(f.times.length, 3)
  assert.equal(f.r.getStats().discarded, 1)
  const bad = fixture({ update: async () => {} })
  bad.r.start(bad.draw)
  assert.throws(() => bad.tick(), /synchronously/)
  assert.equal(bad.r.getStats().state, 'paused')
})

test('pattern creation or fill failure switches once to drawImage on the same frame', () => {
  for (const broken of ['createPattern', 'fillRect']) {
    const f = fixture()
    let failures = 0
    f.screen[broken] = () => { failures++; throw Error('pattern unavailable') }
    f.r.start(f.draw)
    for (let i = 0; i <= 100; i++) f.tick()
    assert.equal(failures, 1)
    assert.deepEqual(f.seen, Array.from({ length: 100 }, (_, i) => i + 1))
    assert.equal(f.r.getStats().blit, 'drawImage')
    assert.equal(f.r.getStats().fallbackCount, 1)
  }
})

test('a limited loop tolerates jitter but still limits fast displays and long stalls', () => {
  for (const hz of [45, 60, 90, 120, 400]) {
    const f = fixture({ fps: 60, doubleBuffer: false })
    f.r.start(f.draw)
    let last = 0
    for (let i = 0; i < hz * 10; i++) {
      const at = i * 1000 / hz + (hz === 60 ? (i % 41 === 0 ? 4 : 0) + Math.sin(i*.17)*.85 + Math.cos(i*4.71)*.44 : 0)
      f.tick(at - last)
      last = at
    }
    assert.equal(f.seen.length, Math.min(hz, 60)*10)
    f.tick(700); f.tick(11)
    assert.equal(f.seen.length, Math.min(hz, 60)*10+1)
  }
})

test('opt-in refill prepares one frame without submitting it and races safely with pause or RAF', () => {
  for (const action of ['refill', 'pause', 'raf', 'input', 'slow']) {
    const f = fixture({ fps: 60, refillAfterInput: true })
    f.r.start((...args) => { f.draw(...args); if (action === 'slow' && args[3] === 3) f.advance(11) })
    f.tick(0); f.tick(17); f.r.requestImmediate(); f.tick(17, false)
    assert.deepEqual(f.seen, [1,3])
    if (action === 'slow') { assert.equal(f.tasks.size, 0); continue }
    const late = [...f.tasks.values()][0]
    if (action === 'pause') {
      f.r.pause(); f.r.resume(); late()
      assert.equal(f.times.length, 3)
    } else if (action === 'raf') {
      f.tick(17, false); late()
      assert.equal(f.tasks.size, 1)
      assert.equal(f.times.length, 3)
    } else {
      if (action === 'input') f.r.requestImmediate()
      f.advance(8); f.pop(f.tasks)()
      assert.deepEqual(f.seen, [1,3])
      assert.equal(f.tasks.size, 0)
      f.tick(9)
      assert.deepEqual(f.seen, [1,3,4])
      assert.equal(f.times.length, action === 'input' ? 4 : 5)
    }
    f.r.destroy()
  }
})

test('profiling uses bounded phase samples and optional pause release discards both slots', () => {
  const f = fixture({ profile: true, releaseOnPause: true, update: () => f.advance(2) })
  f.r.start((...args) => { f.draw(...args); f.advance(3) })
  for (let i = 0; i < 130; i++) f.tick()
  const { profile } = f.r.getStats()
  assert.equal(profile.update.meanMs, 2)
  assert.equal(profile.draw.p95Ms, 3)
  assert.equal(profile.submitGap.samples, 120)
  assert.equal(profile.submitGap.maxMs, 21)
  f.r.pause(); f.r.resume(); f.tick(5000)
  assert.equal(f.contexts.length, 4)
  assert.equal(f.r.getStats().profile.submitGap.maxMs, 21)
  assert.equal(fixture().r.getStats().profile, null)
  for (const key of ['profile','refillAfterInput','releaseOnPause','update']) assert.throws(() => fixture({[key]:1}), TypeError)
})

test('checkpoints submit the correct previous frame once, even when retained or omitted', () => {
  const ids = [], order = []
  const f = fixture({ adaptivePresent:true, onSubmit:(_,id)=>{ ids.push(id); order.push('submit') } })
  let old
  f.r.start((ctx,dt,t,id,submit) => {
    if (old) assert.equal(old(),false)
    if (id === 2) {
      order.push('before')
      assert.equal(submit(),true)
      assert.equal(submit(),false)
      order.push('after')
      old = submit
    }
    f.draw(ctx,dt,t,id)
  })
  f.tick(); f.tick(); f.tick()
  assert.deepEqual(order,['before','submit','after','submit'])
  assert.deepEqual(ids,[1,2])
  assert.deepEqual(f.seen,ids)
  assert.equal(f.r.getStats().earlySubmits,1)
  f.r.destroy()
  assert.equal(old(),false)
})

test('expensive snapshot delays future checkpoints but never blocks end-of-draw submission', () => {
  const f = fixture({adaptivePresent:true,profile:true})
  let cost=2
  const pattern=f.screen.createPattern
  f.screen.createPattern = c=>{f.advance(cost);return pattern(c)}
  const early=[]
  f.r.start((ctx,dt,t,id,submit)=>{
    if (submit) early.push(submit())
    f.draw(ctx,dt,t,id)
  })
  f.tick(); f.tick(); cost=9; f.tick(); cost=2; f.tick()
  assert.deepEqual(early,[true,true,false])
  assert.deepEqual(f.seen,[1,2,3])
  assert.equal(f.r.getStats().profile.draw.maxMs,0)
  assert.ok(f.r.getStats().waitMs>0)
  f.r.requestImmediate(); f.tick()
  assert.equal(f.r.getStats().waitMs,0)
})

test('early callbacks can stop the loop, host failure does not replay draw', () => {
  for (const fail of [false,true]) {
    const f=fixture({adaptivePresent:true,onSubmit:()=>f.r.destroy()})
    if (fail) f.screen.flush=()=>{ throw Error('host') }
    f.r.start((ctx,dt,t,id,submit)=>{ f.draw(ctx,dt,t,id); submit?.() })
    f.tick(); f.tick()
    assert.equal(f.times.length,2)
    assert.equal(f.r.getStats().pending,0)
    if (fail) assert.equal(f.r.getStats().fallback,'blit-failed')
    else assert.equal(f.r.getStats().state,'destroyed')
  }
})

test('stroke guard reads only a disposable surface once, and falls back on instability', () => {
  for (const kind of ['stable','unstable','unavailable']) {
    const f = fixture({ checkStrokes:true })
    const make = f.host.createCanvas
    let probes=0, reads=0
    f.host.createCanvas=(w,h)=>{
      if (w!==16) return make(w,h)
      probes++
      return {getContext:()=>({clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},flush(){},
        getImageData(){
          if(kind==='unavailable') throw Error('no read')
          const data=new Uint8Array(1024)
          data[2]=++reads===3 && kind==='unstable' ? 5 : 1
          return {data}
        }})}
    }
    f.r.start(f.draw); f.tick(); f.r.pause(); f.r.resume(); f.tick()
    assert.equal(probes,1)
    assert.equal(f.r.getStats().strokeStatus,kind)
    assert.equal(f.r.getStats().mode,kind==='unstable'?'direct':'buffered')
    if (kind==='unstable') assert.equal(f.r.getStats().fallback,'unstable-strokes')
  }
})
