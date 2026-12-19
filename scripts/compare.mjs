import { validate } from './validate-run.mjs'
import { readFileSync } from 'node:fs'
import { combine } from './metrics.mjs'
import { strict as assert } from 'node:assert'

const files = process.argv.slice(2)
assert.ok(files.length, 'Pass one or more JSON files from benchmarks/capture.py')
const rows = files.flatMap(file => JSON.parse(readFileSync(file, 'utf8')))
validate(rows)
const fmt = n => n.toFixed(2)
console.log(rows[0].source === 'swap' ? 'Window swaps (not display FPS)\n' : 'Display timing · ' + rows[0].source + '\n')
console.log('| Workload | Direct FPS | Buffered FPS | Change | Direct P95 ms | Buffered P95 ms |')
console.log('|---|---:|---:|---:|---:|---:|')
for (const name of new Set(rows.map(r => r.scene))) {
  const groups = ['direct', 'buffered'].map(m => rows.filter(r => r.scene === name && r.mode === m))
  assert.ok(groups[0].length && groups[0].length === groups[1].length, 'Unbalanced groups')
  const [a, b] = groups.map(combine)
  console.log('| ' + [name, fmt(a.fps), fmt(b.fps), fmt(100 * (b.fps/a.fps - 1)) + '%',
    fmt(a.p95), fmt(b.p95)].join(' | ') + ' |')
}
