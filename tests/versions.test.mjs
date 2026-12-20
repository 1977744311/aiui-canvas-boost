import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { table, verifyPoses, verifyRuns } from '../scripts/version-report.mjs'

const load = name => JSON.parse(readFileSync(new URL('../reports/data/versions-' + name + '.json', import.meta.url)))

test('both generations have complete mirrored version runs and matching whole-screen poses', () => {
  for (const name of ['rg', 'rg2']) {
    for (const stress of [false, true]) {
      const base = name + (stress ? '-stress' : '')
      const rows = load(base)
      assert.equal(rows.length, stress ? 96 : 48)
      verifyPoses(load(base + '-poses'))
      const report = table(rows, stress)
      assert.ok(report.includes(stress ? '4,096 段批量描线' : '512 段批量描线'))
      assert.equal(report.includes('分轮合成 FPS'), stress)
      assert.doesNotMatch(report, /NaN|Infinity|[+-]0\.00%/)
    }
  }
})

test('a missing stage, replayed pair, switched order or inactive feature invalidates a comparison', () => {
  const rows = load('rg')
  assert.throws(() => verifyRuns(rows.slice(1), false))
  assert.throws(() => verifyRuns(rows.concat(rows), false), /Repeated stage/)
  assert.throws(() => verifyRuns(rows, true))
  for (const mutate of [
    data => { data[24].run = 'ABBA' },
    data => { data[0].appNs = 5000000000 },
    data => { data[1].version = '0.4.0' },
    data => { data[1].updates = 0 },
    data => { data[5].layer.bypasses++ },
    data => { data[9].batch.fast = 0 },
    data => { data[13].early = 0 },
    data => { data[17].layer.bitmap = false },
    data => { data[22].gapsNs[0] = 0 }
  ]) {
    const bad = structuredClone(rows)
    mutate(bad)
    assert.throws(() => table(bad, false))
  }
})

test('matching blank or frozen images cannot pass a pose pair', () => {
  const poses = load('rg-poses')
  poses[0].A = poses[1].A
  assert.throws(() => verifyPoses(poses), /Different screenshots/)
  poses[0].B = poses[1].B
  assert.throws(() => verifyPoses(poses), /Unchanged image/)
})
