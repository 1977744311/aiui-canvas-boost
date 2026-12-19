import { readFileSync } from 'node:fs'
import { combine } from './metrics.mjs'
import { strict as assert } from 'node:assert'

const files = process.argv.slice(2)
assert.ok(files.length, 'Pass one or more JSON files from benchmarks/capture.py')
const rows = files.flatMap(file => JSON.parse(readFileSync(file, 'utf8')))
const sources = new Set(rows.map(row => row.source))
assert.ok(sources.size === 1 && ['timeline', 'layer'].includes(rows[0].source), 'Use one clock source')
for (const r of rows) {
  assert.ok(['direct', 'buffered'].includes(r.mode))
  assert.equal(r.appGapsUs.length, r.appFrames)
  assert.ok(r.appGapsUs.every(n => Number.isSafeInteger(n) && n > 0))
  assert.equal(r.appGapsUs.reduce((a, b) => a + b, 0) * 1000, r.appNs)
}
const fmt = n => n.toFixed(2)
console.log('| Workload | Direct FPS | Buffered FPS | Change | Direct P95 ms | Buffered P95 ms |')
console.log('|---|---:|---:|---:|---:|---:|')
for (const name of new Set(rows.map(r => r.scene))) {
  const groups = ['direct', 'buffered'].map(m => rows.filter(r => r.scene === name && r.mode === m))
  assert.ok(groups[0].length && groups[0].length === groups[1].length, 'Unbalanced groups')
  const [a, b] = groups.map(combine)
  console.log('| ' + [name, fmt(a.fps), fmt(b.fps), fmt(100 * (b.fps/a.fps - 1)) + '%',
    fmt(a.p95), fmt(b.p95)].join(' | ') + ' |')
}
