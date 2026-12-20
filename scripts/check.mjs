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
for (const name of ['canvas-layers.js', 'canvas-lines.js', 'canvas-trace.ts']) same(name, 'skills/aiui-canvas-boost/assets/' + name)
for (const dir of ['examples/demo', 'skills/aiui-canvas-boost']) same('LICENSE', dir + '/LICENSE')

for (const line of read('benchmarks/mono3d.sha256').trim().split('\n')) {
  const [expected, name] = line.split('  ')
  const sha = createHash('sha256').update(bytes('benchmarks/mono3d/' + name)).digest('hex')
  assert.equal(sha, expected, name)
}
const report = execFileSync(process.execPath, ['scripts/report.mjs'], { cwd: root, encoding: 'utf8' })
assert.equal(report, read('reports/results.md'), 'Regenerate with node scripts/report.mjs > reports/results.md')
// Check the selected README rows against the same data as the detailed reports.
const table = read('README.md').replaceAll('**', '')
function checkRow(label, scope, rg, rg2 = '—') {
  const row = [label, scope, rg, rg2].join(' | ')
  assert.ok(table.includes(row + ' |'), 'Check ' + label + ' in README')
}
const [fields, ...samples] = read('reports/data/apps.csv').trim().split(/\r?\n/).map(line => line.split(','))
const apps = samples.map(values => Object.fromEntries(fields.map((key, i) => [key, values[i]])))
for (const [app, group, label] of [
  ['整活派对', '全彩 · 17 款游戏稳定期', '17 款游戏，全彩稳定期'],
  ['整活派对', '全彩 · 24 项连续', '全彩 24 项，含切页和加载'],
  ['看穿', '全库', '首页和 50 个机构'],
  ['看穿', '汽车差速器 · 完整播放', '汽车差速器完整播放']
]) {
  const rates = ['一代 RG', '二代 RG'].map(device => {
    const rows = apps.filter(r => r.项目 === app && r.设备 === device && r.范围 === group)
    assert.equal(rows.length, 1, label + ' · ' + device)
    const [r] = rows
    return [r.原版间隔数 * 1e9 / r.原版间隔总时长ns, r.优化版间隔数 * 1e9 / r.优化版间隔总时长ns]
      .map(n => n.toFixed(2)).join(' → ')
  })
  checkRow(label, '整版优化', ...rates)
}
const menu = JSON.parse(read('reports/data/menu.json'))
const matches = JSON.parse(read('reports/data/matches.json'))
const pair = (before, after) => [before, after].map(rows => combine(rows).fps.toFixed(2)).join(' → ')
const versionTables = execFileSync(process.execPath, ['scripts/version-report.mjs'], { cwd: root, encoding: 'utf8' })
assert.ok(read('reports/versions.md').includes(versionTables.trim()), 'Check version tables with npm run report:versions')
const stressRuns = ['rg', 'rg2'].map(id => JSON.parse(read('reports/data/versions-' + id + '-stress.json')))
for (const [scene, label] of [['dial', '2,048 格静态底图'], ['mixed', '底图与 4,096 段动态线条']]) {
  checkRow(label, 'v0.1.0 → v0.4.0', ...stressRuns.map(rows => pair(
    rows.filter(r => r.scene === scene && r.arm === 'A'),
    rows.filter(r => r.scene === scene && r.arm === 'B')
  )))
}
checkRow('首页轮播', '交帧对照', pair(menu.filter(r => r.run === 'rafA'), menu.filter(r => r.run === 'portA')))
checkRow('双人对战', '整版优化', pair(matches.filter(r => r.run === 'before'), matches.filter(r => r.run !== 'before')))
const reportText = read('reports/mono3d.md')
const devices = ['rg', 'rg2'].map(id => JSON.parse(read('reports/data/mono3d-' + id + '.json')))
for (const [scene, label] of Object.entries({
  lines96: 'Canvas 96 段', lines384: 'Canvas 384 段', mesh1536: 'Wasm 1,536 面', mesh6144: 'Wasm 6,144 面'
})) {
  const modes = []
  for (const records of devices) {
    const [a, b] = ['direct','buffered'].map(mode => combine(records.filter(r => r.mode === mode && r.scene === scene)))
    const change = ((b.fps / a.fps - 1) * 100).toFixed(2)
    const percent = (Number(change) > 0 ? '+' : '') + change + '%'
    const left = a.fps.toFixed(2), right = b.fps.toFixed(2)
    modes.push(left + ' → ' + right)
    const interval = a.p95.toFixed(2) + ' → ' + b.p95.toFixed(2)
    assert.ok(reportText.includes([label, left, right, percent, interval].join(' | ')), 'Check ' + scene + ' in the report')
  }
  if (scene === 'lines96' || scene === 'mesh6144') checkRow(label, '交帧对照', ...modes)
}
for (const file of ['README.md', 'docs/api.md', 'benchmarks/README.md', 'benchmarks/versions/README.md', 'reports/versions.md',
                    'reports/apps.md', 'reports/history.md', 'reports/inklab.md', 'reports/mono3d.md',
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
