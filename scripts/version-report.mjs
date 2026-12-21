// Only combine complete pairs of FrameTimeline runs taken on one device.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { combine } from './metrics.mjs'
import { languageArgs } from './language.mjs'

const scenes = ['input', 'dial', 'lines', 'early', 'mixed', 'rings']
const chinese = [
  ['每 250 ms 请求直绘', '表盘 180 刻度', '512 段批量描线', '512 段提前提交', '表盘与 512 段', '四环 96 段'],
  ['每 125 ms 请求直绘', '2,048 格底图', '4,096 段批量描线', '4,096 段提前提交', '底图与 4,096 段', '四环 384 段']
]
const english = [
  ['Direct every 250 ms', '180 dial ticks', 'Batch 512 lines', 'Early submit, 512 lines', 'Dial and 512 lines', 'Rings, 96 segments'],
  ['Direct every 125 ms', '2,048 background cells', 'Batch 4,096 lines', 'Early submit, 4,096 lines', 'Grid and 4,096 lines', 'Rings, 384 segments']
]
const fmt = n => n.toFixed(2)
const compare = (a, b) => fmt(a) + ' → ' + fmt(b)
const percent = pct => Math.abs(pct) < .005 ? '0.00%' : (pct > 0 ? '+' : '') + fmt(pct) + '%'

export function verifyPoses(poses) {
  assert.equal(poses.length, 12)
  for (const [i, p] of poses.entries()) {
    assert.equal(p.scene, scenes[Math.floor(i / 2)])
    assert.equal(p.seconds, i % 2 ? 2.8 : .37)
    assert.match(p.A, /^[a-f0-9]{64}$/)
    assert.equal(p.A, p.B, 'Different screenshots for ' + p.scene + ' at ' + p.seconds)
    if (i % 2) assert.notEqual(p.A, poses[i-1].A, 'Unchanged image in ' + p.scene)
  }
}

export function verifyRuns(rows, stress) {
  assert.equal(typeof stress, 'boolean')
  assert.ok(rows.length && rows.length % 48 === 0, 'Expected pairs of 24-stage runs')
  const seen = new Set()
  for (const [i, r] of rows.entries()) {
    const order = i % 48 < 24 ? 'ABBA' : 'BAAB'
    const j = Math.floor((i % 24) / 4)
    const scene = scenes[order === 'ABBA' ? j : 5-j]
    const arm = order[i % 4]
    const version = arm === 'A' ? '0.1.0' : (!stress && scene === 'input') ? '0.2.0'
      : (!stress && scene === 'dial') ? '0.3.0' : '0.4.0'
    assert.deepEqual([r.run, r.scene, r.arm, r.version, r.stress], [order, scene, arm, version, stress])
    assert.ok(Number.isSafeInteger(r.appFrames) && r.appFrames > 0)
    assert.ok(Number.isSafeInteger(r.appNs) && r.appNs >= 3e9 && r.appNs < 4e9)
    const s = combine([r])
    assert.ok(s.seconds >= 3 && s.seconds < 4)
    const key = JSON.stringify([r.appNs, r.gapsNs])
    assert.ok(!seen.has(key), 'Repeated stage')
    seen.add(key)
    if (scene === 'input') assert.ok(Number.isSafeInteger(r.inputs) && r.inputs >= (stress ? 40 : 20))
    else assert.equal(r.inputs, 0)
    if (arm === 'A') continue
    if (scene === 'input') assert.ok(r.updates > 0)
    if (scene === 'dial' || scene === 'mixed') {
      assert.ok(r.layer.hits > 0 && r.layer.builds === 1 && r.layer.bitmap && r.layer.bypasses === 0)
    }
    if (scene === 'lines' || scene === 'mixed') {
      assert.ok(r.batch.enabled && r.batch.fast > 0 && r.batch.failures === 0 && r.batch.plain === 0)
    }
    if (scene === 'early' || scene === 'mixed') assert.ok(r.early > 0)
  }
}

function values(rows, scene) {
  const group = rows.filter(r => r.scene === scene)
  return ['A', 'B'].map(arm => combine(group.filter(r => r.arm === arm)))
}

export function table(rows, stress, lang = 'zh-CN') {
  verifyRuns(rows, stress)
  const en = lang === 'en'
  const labels = en ? english : chinese
  const result = [en
    ? '| Workload | Version B | Display FPS (A → B) | Change | P95 ms (A → B) | 1% low (A → B) | Submit FPS (A → B) |'
    : '| 场景 | B 版本 | 合成 FPS（A → B） | 变化 | P95 ms（A → B） | 1% low（A → B） | 提交 FPS（A → B） |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: |']
  for (const [i, scene] of scenes.entries()) {
    const [a, b] = values(rows, scene)
    const version = rows.find(r => r.scene === scene && r.arm === 'B').version
    result.push('| ' + [labels[Number(stress)][i], version, compare(a.fps, b.fps),
      percent((b.fps / a.fps - 1) * 100), compare(a.p95, b.p95),
      compare(a.low, b.low), compare(a.submit, b.submit)].join(' | ') + ' |')
  }
  if (rows.length > 48) {
    result.push('', en ? 'Display FPS per run (A → B)' : '分轮合成 FPS（A → B）', '')
    const runs = []
    for (let i = 0; i < rows.length; i += 24) runs.push(rows.slice(i, i + 24))
    result.push((en ? '| Workload | ' : '| 场景 | ') + runs.map((r, i) => (i + 1) + ' · ' + r[0].run).join(' | ') + ' |',
      '| --- |' + ' ---: |'.repeat(runs.length))
    for (const [i, scene] of scenes.entries()) {
      const rates = runs.map(run => compare(...values(run, scene).map(v => v.fps)))
      result.push('| ' + [labels[Number(stress)][i], ...rates].join(' | ') + ' |')
    }
  }
  return result.join('\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {args, lang} = languageArgs()
  if (args[0] === '--poses') {
    assert.equal(args.length, 2, 'Expected a pose JSON file')
    verifyPoses(JSON.parse(readFileSync(args[1])))
    console.log('OK · 12 whole-screen PNG pairs')
  } else if (args.length) {
    assert.equal(args.length % 2, 0, 'Give ABBA.json followed by BAAB.json for each pair')
    const rows = args.flatMap(file => {
      const records = JSON.parse(readFileSync(file))
      assert.equal(records.length, 24)
      return records
    })
    console.log(table(rows, rows[0].stress, lang))
  } else {
    for (const stress of [true, false]) {
      for (const id of ['rg', 'rg2']) {
        const file = 'versions-' + id + (stress ? '-stress' : '')
        const load = suffix => JSON.parse(readFileSync(new URL('../reports/data/' + file + suffix + '.json', import.meta.url)))
        const data = load('')
        assert.equal(data.length, stress ? 96 : 48)
        verifyPoses(load('-poses'))
        const title = lang === 'en'
          ? (stress ? 'Heavy load' : 'Standard load') + ' · ' + (id === 'rg' ? 'RG 1' : 'RG 2')
          : (stress ? '高负载' : '常规负载') + ' · ' + (id === 'rg' ? '一代' : '二代') + ' RG'
        console.log('### ' + title + '\n')
        console.log(table(data, stress, lang) + '\n')
      }
    }
  }
}
