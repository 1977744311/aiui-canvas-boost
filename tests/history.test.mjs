import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { combine, summarize, clashes } from '../scripts/metrics.mjs'

const load = name => JSON.parse(readFileSync(new URL('../reports/data/' + name + '.json', import.meta.url)))

test('historical display metrics can be reconstructed from numeric timings alone', () => {
  const games = load('matches'), menu = load('menu')
  assert.equal(games.length, 20)
  for (const row of [...games, ...menu]) {
    assert.equal(row.quality.reduce((a, b) => a + b, 0), row.appFrames)
    assert.ok(row.appNs > 0)
  }
  const info = rows => {
    const s = combine(rows)
    return [s.fps.toFixed(2), s.clash.fps.toFixed(2), s.intervals, s.over100]
  }
  assert.deepEqual(info(games.slice(0, 4)), ['17.11', '16.94', 6002, 66])
  assert.deepEqual(info(games.slice(4)), ['42.37', '40.79', 58955, 0])
  assert.deepEqual(menu.map(r => combine([r]).fps.toFixed(2)),
    ['11.05', '11.50', '27.10', '42.85', '47.45', '47.39'])
})

test('metrics retain outliers and use elapsed time, not mean per-run FPS', () => {
  const gaps = [...Array(99).fill(10_000_000), 110_000_000]
  const s = combine([{ gapsNs: gaps.slice(0, 99) }, { gapsNs: gaps.slice(-1) }])
  assert.equal(s.fps, 1000 / 11)
  assert.equal(s.low, 100 / 11)
  assert.equal(s.p95, 10)
  assert.equal(s.over100, 1)
  assert.throws(() => summarize([1, 0, 2]))
  assert.throws(() => clashes({ clashes: [[0, 2], [1, 4]], gapsNs: gaps }))
})
