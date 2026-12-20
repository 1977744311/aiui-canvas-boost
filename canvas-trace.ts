// AIUI Canvas Boost · MIT · Copyright (c) 2026 Steven
// Optional Ink compiler adapter. Import lazily on compatible hosts.
import { offload } from 'ink:compiler'

export const traceSegments = offload(function (ctx: CanvasRenderingContext2D, points: Float64Array, n: number) {
  for (let i = 0; i < n; i += 4) {
    ctx.moveTo(points[i], points[i + 1])
    const x = points[i + 2], y = points[i + 3]
    ctx.lineTo(x, y)
  }
})
