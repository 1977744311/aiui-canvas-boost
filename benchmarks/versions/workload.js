import { createRenderer as baseline } from './baseline.js'
import { createRenderer as scheduler } from './scheduler.js'
import { createRenderer as latest } from './canvas-boost.js'
import { createLayer as layer3 } from './layers3.js'
import { createLayer } from './canvas-layers.js'
import { createLineBatch } from './canvas-lines.js'
import { tubeOrbit } from './mono3d/examples/tubes.js'

export const stress = false
export const scenes = ['input','dial','lines','early','mixed','rings']
export const versions = ['0.2.0','0.3.0','0.4.0','0.4.0','0.4.0','0.4.0']
const TAU = Math.PI * 2
function dial(ctx) {
  if (stress) {
    // 64 × 32 cells. No compositing tricks or resolution changes between arms.
    for (let j=0;j<32;j++) {
      for (let i=0;i<64;i++) {
        ctx.fillStyle = (i+j)%7===0 ? '#245940' : '#153929'
        ctx.fillRect(16+7*i,16+10*j,4,6)
      }
    }
    return
  }
  for (let i = 0; i < 180; i++) {
    const a = i * TAU / 180
    const inner = i % 5 ? 146 : 135
    const c = Math.cos(a), s = Math.sin(a)
    ctx.beginPath()
    ctx.strokeStyle = i % 5 ? '#245940' : '#73ff98'
    ctx.lineWidth = i % 5 ? 1 : 2
    ctx.moveTo(240 + inner*c,176 + inner*s)
    ctx.lineTo(240 + 155*c,176 + 155*s)
    ctx.stroke()
  }
}
function pointer(ctx,t) {
  ctx.strokeStyle = '#6aff90'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(240,176)
  ctx.lineTo(240 + 130*Math.cos(t*2),176 + 130*Math.sin(t*2))
  ctx.stroke()
}
function plain(ctx,points) {
  ctx.beginPath()
  for(let i=0; i<points.length; i+=4) {
    ctx.moveTo(points[i],points[i+1])
    ctx.lineTo(points[i+2],points[i+3])
  }
  ctx.stroke()
}

export function workload(name, arm, trace, noCache = false) {
  const next = arm === 'B'
  const version = next ? (stress ? '0.4.0' : versions[scenes.indexOf(name)]) : '0.1.0'
  const factory = !next ? baseline : version === '0.4.0' ? latest : scheduler
  const mixed = name === 'mixed', input = name === 'input'
  const layer = !noCache && next && (name === 'dial' || mixed) ?
    (mixed || stress ? createLayer : layer3)({width:480,height:352}) : null
  const batch = next && (name === 'lines' || mixed) ? createLineBatch({trace}) : null
  const points = new Float64Array(128*4)
  const painters = new Map()
  let updates = 0
  const options = {
    width:480, height:352, doubleBuffer:true, fps:input ? 60 : undefined,
    refillAfterInput:next && input, update:next && input ? () => {updates++} : undefined,
    adaptivePresent:next && (name === 'early' || mixed)
  }
  function draw(ctx,dt,t,id,checkpoint) {
    if (name === 'rings') {
      if (!painters.has(ctx)) painters.set(ctx,tubeOrbit(ctx,stress ? 96 : 24))
      return painters.get(ctx)(t,.05*Math.sin(1.4*t))
    }
    if (input) {
      ctx.fillStyle = '#61ff90'
      for (let i=0;i<32;i++) {
        const h = 94 + 68 * Math.sin(t * 4 - i * .35)
        ctx.fillRect(18 + i * 14,176 - h / 2,10,h)
      }
      return
    }
    if (layer) layer.draw(ctx,0,dial)
    else if (name==='dial' || mixed) dial(ctx)
    if (name==='dial') return pointer(ctx,t)
    ctx.lineWidth = 1
    const rows = stress ? 32 : 4
    for (let row=0;row<rows;row++) {
      for(let i=0;i<128;i++) {
        const j = i * 4, x = 49+i*3
        const y = (stress ? 17 + row*10 : 85 + row*60) + (stress ? 5 : 18)*Math.sin(i*.12 + t*2 + row)
        points[j]=x; points[j+1]=y; points[j+2]=x+1; points[j+3]=y+10
      }
      if (checkpoint && (row===0 || row===rows/2 || (stress && row===24))) checkpoint()
      ctx.strokeStyle = row%2 ? '#51cb85' : '#83ff91'
      if (batch) batch.stroke(ctx,points)
      else plain(ctx,points)
    }
  }
  return { factory, options, version, draw,
    warm: () => layer ? layer.prewarm(0,dial) : Promise.resolve(true),
    stats: () => ({ layer:layer?.getStats(), batch:batch?.getStats(), updates }),
    destroy() { layer?.destroy(); painters.clear() } }
}
