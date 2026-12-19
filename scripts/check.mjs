import assert from 'node:assert/strict'
import { combine } from './metrics.mjs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, realpathSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const bytes = path => readFileSync(resolve(root, path))
const read = path => bytes(path).toString()
function same(source, target) {
  assert.ok(bytes(source).equals(bytes(target)), 'Out of sync: ' + target)
}

for (const path of ['examples/demo/canvas-boost.js', 'skills/aiui-canvas-boost/assets/canvas-boost.js']) {
  same('canvas-boost.js', path)
}
for (const dir of ['examples/demo', 'skills/aiui-canvas-boost']) same('LICENSE', dir + '/LICENSE')

for (const line of read('benchmarks/mono3d.sha256').trim().split('\n')) {
  const [expected, name] = line.split('  ')
  const sha = createHash('sha256').update(bytes('benchmarks/mono3d/' + name)).digest('hex')
  assert.equal(sha, expected, name)
}
const report = execFileSync(process.execPath, ['scripts/report.mjs'], { cwd: root, encoding: 'utf8' })
assert.equal(report, read('reports/results.md'), 'Regenerate with node scripts/report.mjs > reports/results.md')
// The front page should quote the same pooled statistics as the raw traces.
const table = read('README.md').replaceAll('**', '')
const reportText = read('reports/mono3d.md')
const devices = ['rg', 'rg2'].map(id => JSON.parse(read('reports/data/mono3d-' + id + '.json')))
for (const [scene, label] of Object.entries({
  lines96: 'Canvas 96 段', lines384: 'Canvas 384 段', mesh1536: 'Wasm 1,536 面', mesh6144: 'Wasm 6,144 面'
})) {
  const modes = [], changes = []
  for (const records of devices) {
    const [a, b] = ['direct','buffered'].map(mode => combine(records.filter(r => r.mode === mode && r.scene === scene)))
    const change = ((b.fps / a.fps - 1) * 100).toFixed(2)
    const percent = (Number(change) > 0 ? '+' : '') + change + '%'
    const left = a.fps.toFixed(2), right = b.fps.toFixed(2)
    modes.push(left + ' → ' + right)
    changes.push(percent)
    const interval = a.p95.toFixed(2) + ' → ' + b.p95.toFixed(2)
    assert.ok(reportText.includes([label, left, right, percent, interval].join(' | ')), 'Check ' + scene + ' in the report')
  }
  assert.ok(table.includes([label, ...modes, ...changes].join(' | ')), 'Check ' + scene + ' in README')
}
for (const file of ['README.md', 'docs/api.md', 'benchmarks/README.md', 'reports/history.md', 'reports/inklab.md', 'reports/mono3d.md',
                    'skills/aiui-canvas-boost/SKILL.md']) {
  for (const [, link] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https:|^#/.test(link)) continue
    const path = resolve(root, dirname(file), link.split('#')[0])
    assert.ok(existsSync(path) && realpathSync(path).startsWith(root), file + ' -> ' + link)
  }
}

for (const version of ['0.21.1', '0.22.0']) {
  const data = JSON.parse(read('reports/data/ink-' + version + '.json'))
  assert.equal(data.engineBuild, version)
  assert.equal(data.mono3d.completed.length, 16)
  assert.equal(data.poses.pairs.length, 32)
  assert.ok(data.poses.pairs.every(item => item.direct === item.buffered))
  if (version === '0.21.1') {
    for (const scene of ['lines96', 'mesh6144']) {
      const expected = data.poses.pairs.find(p => p.scene === scene && p.seconds === 2.8)
      assert.equal(expected.direct, createHash('sha256').update(bytes('docs/' + scene + '.png')).digest('hex'))
    }
  }
  for (const [kind, row] of Object.entries({AB: data.pixels, ...data.controls})) {
    for (const key of ['first', 'repeat']) {
      const counts = Object.values(row.differentPixels).flatMap(scene => scene[key])
      assert.equal(counts.length, 32, kind)
      assert.equal(counts.filter(n => n === 0).length, row[key].identical)
      assert.equal(counts.reduce((a,b) => a+b, 0), row[key].differences)
    }
  }
}
for (const device of ['rg', 'rg2']) {
  const file = 'reports/data/poses-' + device + '.json'
  const pairs = JSON.parse(read(file))
  const reference = JSON.parse(read('reports/data/ink-0.21.1.json')).poses.pairs
  assert.equal(pairs.length, 32)
  for (const [i, p] of pairs.entries()) {
    assert.equal(p.scene, reference[i].scene)
    assert.equal(p.seconds, reference[i].seconds)
    assert.match(p.direct, /^[a-f0-9]{64}$/)
    assert.match(p.buffered, /^[a-f0-9]{64}$/)
  }
  for (const mode of ['direct','buffered']) assert.equal(new Set(pairs.map(p => p[mode])).size, 32)
  const different = pairs.filter(p => p.direct !== p.buffered).map(p => [p.scene, p.seconds])
  // Preserve the actual first capture including its single system-overlay difference.
  assert.deepEqual(different, device === 'rg' ? [] : [['lines96', 0]])
}
const spot = JSON.parse(read('reports/data/poses-rg2-recheck.json'))
const first = JSON.parse(read('reports/data/poses-rg2.json'))[0]
const pngHash = name => createHash('sha256').update(bytes('docs/rg2-' + name + '.png')).digest('hex')
assert.equal(pngHash('start'), first.direct)
assert.equal(pngHash('steady'), spot.repeat.direct)
assert.equal(spot.repeat.direct, spot.repeat.buffered)
assert.equal(pngHash('hint'), spot.hintRun.buffered)
assert.equal(spot.hintRun.buffered, spot.hintRun.direct)
assert.equal(spot.hintRun.afterHint, spot.repeat.direct)
assert.ok(spot.originalDirectToRepeat.top >= spot.canvasHeight && spot.hintRun.top >= spot.canvasHeight)
console.log('OK · synchronized copies, upstream files, reports and local links')
