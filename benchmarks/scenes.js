import { tubeOrbit } from './mono3d/examples/tubes.js'

const W = 480, H = 352

export function makeScene(name, orbit) {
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
