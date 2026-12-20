import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvasPool, createLayer } from '../canvas-layers.js'

function setup(options = {}) {
  const output = [], paints = [], attempts = []
  const pool = createCanvasPool({
    deferMs: 0,
    createCanvas(w, h) {
      const ctx = { save(){}, restore(){}, clearRect(){this.value = null}, beginPath(){}, flush(){} }
      const canvas = { w, h, getContext: () => ctx }
      attempts.push(canvas)
      return canvas
    }, ...options
  })
  const ctx = { save(){}, restore(){}, drawImage(img){output.push(img.value || img.getContext().value)} }
  const paint = name => c => { paints.push(name); c.value = name }
  return { pool, output, attempts, ctx, paints, paint,
    layer: (w = 20, h = 10) => createLayer({width:w,height:h,pool}) }
}

test('a static layer is drawn once across rotating contexts, key changes and invalidation rebuild', () => {
  const f = setup(), a = f.layer()
  for (let i=0; i<60; i++) assert.ok(a.draw({...f.ctx}, 0, f.paint('grid')))
  a.draw(f.ctx, 1, f.paint('axis'))
  a.invalidate()
  a.draw(f.ctx, 1, f.paint('new'))
  assert.deepEqual(f.paints, ['grid','axis','new'])
  assert.deepEqual(a.getStats(), {builds:3,hits:59,bypasses:0,bitmap:false})
  assert.equal(f.attempts.length,1)
  assert.equal(f.output.length,62)
  f.pool.destroy()
  assert.throws(() => a.draw(f.ctx,1,f.paint('new')),/destroyed/)
  assert.equal(f.pool.getStats().pixels,0)
})

test('pool enforces count and pixel limits and evicts wrong-sized idle sheets', () => {
  const f = setup({maxCanvases:1,maxPixels:220}), a=f.layer(), b=f.layer(10,10)
  assert.ok(a.draw(f.ctx,'a',f.paint('a')))
  assert.equal(b.draw(f.ctx,'b',f.paint('b')),false)
  a.destroy()
  assert.ok(b.draw(f.ctx,'c',f.paint('c')))
  assert.equal(f.pool.getStats().pixels,100)
  assert.equal(f.attempts.length,2)
  assert.equal(f.layer(40,40).draw(f.ctx,0,f.paint('large')),false)
  f.pool.destroy()
})

test('prewarm is deferred and a pending conversion cannot leak or recycle a live canvas', async () => {
  let finish, started, closed=0
  const ready = new Promise(resolve => { started=resolve })
  const f=setup({toBitmap: () => new Promise(resolve => { finish=resolve; started() })})
  const a=f.layer(), p=a.prewarm(0,f.paint('a'))
  assert.equal(f.paints.length,0)
  await ready
  a.draw(f.ctx,1,f.paint('b'))
  assert.equal(f.attempts.length,2)
  finish({close(){closed++}})
  assert.equal(await p,false)
  assert.equal(closed,1)
  f.pool.destroy()
  assert.equal(f.pool.getStats().count,0)
})

test('a newer warm request cancels queued work and converted bitmaps close once', async () => {
  let closed=0
  const f=setup({toBitmap:c=>({value:c.getContext().value,close(){closed++}})})
  const a=f.layer()
  const old=a.prewarm(1,f.paint('one')), fresh=a.prewarm(2,f.paint('two'))
  assert.equal(await old,false)
  assert.equal(await fresh,true)
  a.draw(f.ctx,2,f.paint('unused'))
  assert.deepEqual(f.output,['two'])
  assert.equal(a.getStats().bitmap,true)
  const cancelled=a.prewarm(3,f.paint('three'))
  f.pool.destroy(); f.pool.destroy()
  assert.equal(await cancelled,false)
  assert.equal(closed,1)
  assert.deepEqual(f.paints,['two'])
  assert.equal(f.pool.getStats().pixels,0)
})

test('snapshot failure retains the source, blit failure paints directly and paint errors propagate', async () => {
  const f=setup({toBitmap:async()=>{throw Error('unsupported')}}), a=f.layer()
  assert.equal(await a.prewarm('a',f.paint('a')),true)
  assert.ok(a.draw(f.ctx,'a',f.paint('not needed')))
  assert.equal(a.draw({...f.ctx, drawImage(){throw Error('unsupported')}},'a',f.paint('fallback')),false)
  assert.deepEqual(f.paints,['a','fallback'])
  assert.throws(()=>a.draw(f.ctx,'b',()=>{throw Error('bad paint')}),/bad paint/)
  assert.throws(()=>a.draw(f.ctx,'c',async()=>{}),/synchronously/)
  assert.equal(f.pool.getStats().pixels,0)
})
