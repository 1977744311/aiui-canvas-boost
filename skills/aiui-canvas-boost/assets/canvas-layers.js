// AIUI Canvas Boost · MIT · Copyright (c) 2026 Steven
// Optional fixed-size layers. Rendering is synchronous, prewarming is explicit.
const makeCanvas = (w, h) => typeof Canvas === 'function' ? new Canvas(w, h) : null
const makeBitmap = canvas => typeof createImageBitmap === 'function' ? createImageBitmap(canvas) : null
const positive = n => Number.isSafeInteger(n) && n > 0

export function createCanvasPool({ maxCanvases = 8, maxPixels = 480 * 352 * 4,
  createCanvas = makeCanvas, toBitmap = makeBitmap, deferMs = 6 } = {}) {
  if (!positive(maxCanvases) || !positive(maxPixels) || !Number.isFinite(deferMs) || deferMs < 0)
    throw new RangeError('Invalid pool limits')
  if (typeof createCanvas !== 'function' || typeof toBitmap !== 'function') throw new TypeError('Invalid canvas factory')
  const idle = [], layers = new Set(), work = []
  let pixels = 0, count = 0, timer = null, busy = false, closed = false, allocations = 0
  function drop(slot) {
    pixels -= slot.size
    count--
  }
  function acquire(w, h) {
    const size = w * h
    if (closed || size > maxPixels) return null
    const i = idle.findIndex(s => s.w === w && s.h === h)
    if (i >= 0) return idle.splice(i, 1)[0]
    while (idle.length && (count >= maxCanvases || pixels + size > maxPixels)) drop(idle.shift())
    if (count >= maxCanvases || pixels + size > maxPixels) return null
    try {
      const canvas = createCanvas(w, h)
      const ctx = canvas && canvas.getContext('2d')
      if (!ctx || !ctx.flush) return null
      count++; pixels += size; allocations++
      return { canvas, ctx, w, h, size }
    } catch { return null }
  }
  function release(slot) {
    if (closed) drop(slot)
    else idle.push(slot)
  }
  function pump() {
    if (closed || busy || timer !== null || !work.length) return
    timer = setTimeout(async () => {
      timer = null
      const task = work.shift()
      busy = true
      try { task.resolve(await task.run()) }
      catch (error) { task.reject(error) }
      finally { busy = false; pump() }
    }, deferMs)
  }
  function cancel(layer) {
    const i = work.findIndex(t => t.layer === layer)
    if (i >= 0) work.splice(i, 1)[0].resolve(false)
    if (!work.length && timer !== null) { clearTimeout(timer); timer = null }
  }
  function enqueue(layer, run) {
    return new Promise((resolve, reject) => {
      cancel(layer)
      work.push({ layer, run, resolve, reject })
      pump()
    })
  }
  function destroy() {
    closed = true
    for (const layer of layers) layer.destroy()
    while (idle.length) drop(idle.pop())
  }
  function getStats() {
    return { allocations, count, pixels, idle: idle.length, pending: work.length + Number(busy) }
  }
  // A converted bitmap replaces its leased canvas in the budget. If space
  // permits, the old canvas stays available for the next exact-size request.
  function convert(slot) {
    if (!closed && count < maxCanvases && pixels + slot.size <= maxPixels) {
      pixels += slot.size
      count++
      release(slot)
    }
  }
  function attach(layer) {
    if (closed) throw new Error('Pool destroyed')
    layers.add(layer)
    return { acquire, release, drop, convert, toBitmap, cancel, enqueue, deferMs,
      detach: () => layers.delete(layer) }
  }
  return { attach, getStats, destroy }
}

export function createLayer({ width, height, pool = createCanvasPool() } = {}) {
  if (!positive(width) || !positive(height)) throw new RangeError('Invalid layer size')
  let entry = null, closed = false, generation = 0, hits = 0, builds = 0, bypasses = 0
  const layer = { draw, prewarm, invalidate, destroy, getStats }
  const storage = pool.attach(layer)

  function invalidate() {
    generation++
    storage.cancel(layer)
    const old = entry
    entry = null
    if (old && !old.reading) dispose(old)
  }
  function dispose(item) {
    if (item.image) {
      item.image.close?.()
      storage.drop(item)
    } else if (item.slot) storage.release(item.slot)
  }
  function destroy() {
    if (closed) return
    closed = true
    invalidate()
    storage.detach()
  }
  function paintInto(ctx, paint) {
    ctx.save()
    try {
      const result = paint(ctx)
      if (result && typeof result.then === 'function') throw new TypeError('Paint synchronously')
    } finally { ctx.restore() }
  }
  function build(key, paint) {
    if (closed) throw new Error('Layer destroyed')
    if (entry && Object.is(entry.key, key)) return entry
    invalidate()
    const slot = storage.acquire(width, height)
    const current = { key, slot, size: width * height }
    if (!slot) return (entry = current)
    const ctx = slot.ctx
    try {
      ctx.clearRect(0, 0, width, height)
      ctx.beginPath()
      paintInto(ctx, paint)
    } catch (err) { storage.drop(slot); throw err }
    try { ctx.flush(); builds++ }
    catch { storage.drop(slot); current.slot = null }
    entry = current
    return current
  }
  function draw(ctx, key, paint) {
    const cached = entry && Object.is(entry.key, key)
    const item = build(key, paint)
    const source = item.image || item.slot?.canvas
    if (source) {
      ctx.save()
      try {
        ctx.fillStyle = '#fff'
        ctx.drawImage(source, 0, 0)
        if (cached) hits++
        return true
      } catch {
        // The destination cannot accept this image. Disable caching for this key.
        invalidate()
        entry = { key }
      } finally { ctx.restore() }
    }
    bypasses++
    paintInto(ctx, paint)
    return false
  }
  function prewarm(key, paint) {
    if (closed) return Promise.resolve(false)
    const ticket = generation
    return storage.enqueue(layer, async () => {
      if (closed || ticket !== generation) return false
      const item = build(key, paint)
      if (item.image) return true
      if (!item.slot) return false
      // Pin until the deferred read completes, even if the key changes.
      item.reading = true
      try {
        await new Promise(resolve => setTimeout(resolve, storage.deferMs))
        if (entry !== item) return false
        let image
        try { image = await storage.toBitmap(item.slot.canvas) }
        catch { return entry === item }
        if (entry !== item) { image?.close?.(); return false }
        if (image) {
          storage.convert(item.slot)
          item.slot = null
          item.image = image
        }
        return true
      } finally {
        item.reading = false
        if (entry !== item) dispose(item)
      }
    })
  }
  function getStats() { return { hits, builds, bypasses, bitmap: !!entry?.image } }
  return layer
}
