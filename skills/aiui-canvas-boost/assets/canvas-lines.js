// AIUI Canvas Boost · MIT · Copyright (c) 2026 Steven
// Independent same-style segments, in Canvas units: [x0,y0,x1,y1, ...].
// Only batch paths that can share one stroke without changing alpha or joins.
export function createLineBatch({ trace, capacity = 4096 } = {}) {
  if (!Number.isSafeInteger(capacity) || capacity <= 0) throw new RangeError('Expected positive segment capacity')
  if (trace != null && typeof trace !== 'function') throw new TypeError('Invalid trace')
  let enabled = !!trace, fast = 0, plain = 0, failures = 0
  const scratch = trace ? new Float64Array(capacity * 4) : null
  function stroke(ctx, points, length = points.length) {
    if (!Number.isSafeInteger(length) || length < 0 || length > points.length || length % 4)
      throw new RangeError('Expected groups of four coordinates')
    if (!length) return
    ctx.beginPath()
    let traced = false
    if (enabled && length <= scratch.length) {
      let block = points
      if (!(points instanceof Float64Array) || points.byteOffset !== 0) {
        for (let i = 0; i < length; i++) scratch[i] = points[i]
        block = scratch
      }
      try {
        trace(ctx, block, length)
        traced = true
        fast++
      } catch {
        // No stroke yet. Remove any partial path before the synchronous fallback.
        ctx.beginPath()
        failures++
        enabled = false
      }
    }
    if (!traced) {
      for (let i = 0; i < length; i += 4) {
        ctx.moveTo(points[i], points[i + 1])
        ctx.lineTo(points[i + 2], points[i + 3])
      }
      plain++
    }
    ctx.stroke()
  }
  return { stroke, getStats: () => ({ fast, plain, failures, enabled }) }
}
