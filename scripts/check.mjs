import assert from 'node:assert/strict'
import { combine } from './metrics.mjs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, realpathSync } from 'node:fs'
import { resolve, dirname, basename } from 'node:path'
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
const localized = (file,lang) => lang === 'en' ? file : file.replace(/\.md$/, '.zh-CN.md')
const languages = ['zh-CN','en']
const readmes = languages.map(lang => read(localized('README.md',lang)).replaceAll('**',''))
for (const lang of languages) {
  const generate = script => execFileSync(process.execPath, ['scripts/'+script+'.mjs','--lang='+lang], {cwd:root, encoding:'utf8'})
  assert.equal(generate('report'), read(localized('reports/results.md',lang)), 'Regenerate the '+lang+' report')
  const tables = generate('version-report').trim()
  assert.ok(read(localized('reports/versions.md',lang)).includes(tables), 'Check the '+lang+' version tables')
}
// Verify the two summaries independently against the recorded intervals.
function checkRow(labels, scopes, rg, rg2 = '—') {
  for (const [i,table] of readmes.entries()) {
    const row = [labels[i], scopes[i], rg, rg2].join(' | ')
    assert.ok(table.includes(row + ' |'), 'Check ' + labels[i] + ' in README')
  }
}
const appScope = ['整版优化','Whole app']
const bufferScope = ['交帧对照','Direct → buffered']
const [fields, ...samples] = read('reports/data/apps.csv').trim().split(/\r?\n/).map(line => line.split(','))
const apps = samples.map(values => Object.fromEntries(fields.map((key, i) => [key, values[i]])))
assert.equal(apps.length, 24)
for (const lang of languages) {
  const appReport=read(localized('reports/apps.md',lang))
  for (const r of apps) {
    const pair = field => r['原版'+field]+' → '+r['优化版'+field]
    const row = [pair('平均FPS'),r.平均FPS增幅,pair('最慢一秒帧数'),pair('P95间隔ms')].join(' | ')
    assert.ok(appReport.includes(row),lang+' '+r.项目+' '+r.设备+' '+r.范围)
  }
}
for (const [app, group, label, en] of [
  ['整活派对', '全彩 · 17 款游戏稳定期', '17 款游戏，全彩稳定期', '17 games, steady state'],
  ['整活派对', '全彩 · 24 项连续', '全彩 24 项，含切页和加载', '24 items including transitions'],
  ['看穿', '全库', '首页和 50 个机构', 'Menu and 50 mechanisms'],
  ['看穿', '汽车差速器 · 完整播放', '汽车差速器完整播放', 'Full differential animation']
]) {
  const rates = ['一代 RG', '二代 RG'].map(device => {
    const rows = apps.filter(r => r.项目 === app && r.设备 === device && r.范围 === group)
    assert.equal(rows.length, 1, label + ' · ' + device)
    const [r] = rows
    return [r.原版间隔数 * 1e9 / r.原版间隔总时长ns, r.优化版间隔数 * 1e9 / r.优化版间隔总时长ns]
      .map(n => n.toFixed(2)).join(' → ')
  })
  checkRow([label,en], appScope, ...rates)
}
const menu = JSON.parse(read('reports/data/menu.json'))
const matches = JSON.parse(read('reports/data/matches.json'))
const pair = (before, after) => [before, after].map(rows => combine(rows).fps.toFixed(2)).join(' → ')
const stressRuns = ['rg', 'rg2'].map(id => JSON.parse(read('reports/data/versions-' + id + '-stress.json')))
for (const [scene, label, en] of [
  ['dial', '2,048 格静态底图','2,048 background cells'],
  ['mixed', '底图与 4,096 段动态线条','Grid and 4,096 lines'],
  ['early', '4,096 段提前提交','Early submit, 4,096 lines']
]) {
  checkRow([label,en], languages.map(()=>'v0.1.0 → v0.4.0'), ...stressRuns.map(rows => pair(
    rows.filter(r => r.scene === scene && r.arm === 'A'),
    rows.filter(r => r.scene === scene && r.arm === 'B')
  )))
}
checkRow(['首页轮播','Menu carousel'], bufferScope, pair(menu.filter(r => r.run === 'rafA'), menu.filter(r => r.run === 'portA')))
checkRow(['双人对战','Two-player matches'], appScope, pair(matches.filter(r => r.run === 'before'), matches.filter(r => r.run !== 'before')))
const reportText = languages.map(lang => read(localized('reports/mono3d.md',lang)))
const devices = ['rg', 'rg2'].map(id => JSON.parse(read('reports/data/mono3d-' + id + '.json')))
for (const [scene, label] of Object.entries({
  lines96: ['Canvas 96 段','Canvas, 96 segments'], lines384: ['Canvas 384 段','Canvas, 384 segments'],
  mesh1536: ['Wasm 1,536 面','Wasm, 1,536 triangles'], mesh6144: ['Wasm 6,144 面','Wasm, 6,144 triangles']
})) {
  const modes = []
  for (const records of devices) {
    const [a, b] = ['direct','buffered'].map(mode => combine(records.filter(r => r.mode === mode && r.scene === scene)))
    const change = ((b.fps / a.fps - 1) * 100).toFixed(2)
    const percent = (Number(change) > 0 ? '+' : '') + change + '%'
    const left = a.fps.toFixed(2), right = b.fps.toFixed(2)
    modes.push(left + ' → ' + right)
    const interval = a.p95.toFixed(2) + ' → ' + b.p95.toFixed(2)
    for (const [i,body] of reportText.entries()) {
      assert.ok(body.includes([label[i], left, right, percent, interval].join(' | ')), 'Check ' + scene + ' in the '+languages[i]+' report')
    }
  }
  if (scene === 'lines96' || scene === 'mesh6144') checkRow(label, bufferScope, ...modes)
}
const guides = [
  'README.md', 'docs/api.md', 'benchmarks/README.md', 'benchmarks/versions/README.md',
  'reports/versions.md', 'reports/apps.md', 'reports/history.md', 'reports/inklab.md',
  'reports/mono3d.md', 'reports/results.md', 'skills/aiui-canvas-boost/SKILL.md',
  'skills/aiui-canvas-boost/references/integration.md', 'skills/aiui-canvas-boost/references/measurement.md'
]
function checkLinks(file) {
  for (const [,md,html] of read(file).matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
    const link=md||html
    if (link.startsWith('https:')) continue
    const [relative,anchor]=link.split('#')
    const path = relative ? resolve(root,dirname(file),relative) : resolve(root,file)
    assert.ok(existsSync(path) && realpathSync(path).startsWith(root), file + ' -> ' + link)
    if (anchor && path.endsWith('.md')) {
      const body=read(path)
      const headings=Array.from(body.matchAll(/^#+ (.+)$/gm), m =>
        m[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replace(/ /g,'-'))
      assert.ok(headings.includes(anchor) || body.includes('id="'+anchor+'"'), file+' -> '+link)
    }
  }
}
checkLinks('CHANGELOG.md')
for (const en of guides) {
  const zh = localized(en,'zh-CN')
  for (const [file,other] of [[zh,en],[en,zh]]) {
    assert.ok(read(file).includes(']('+basename(other)+')'),file+' needs a language switch')
    checkLinks(file)
  }
}
const page = body => body.match(/```html\n([\s\S]*?)```/)[1]
assert.equal(page(readmes[0]),page(readmes[1]))
for (const part of ['script def','script setup','page','style']) assert.ok(page(readmes[0]).includes('<'+part+'>'))
for (const file of ['docs/architecture.svg','docs/architecture.en.svg']) {
  assert.ok(read(file).includes('AIUI Canvas Boost') && read(file).includes('draw(ctx,'))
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
console.log('OK · synchronized copies, upstream files, bilingual reports, examples and local links')
