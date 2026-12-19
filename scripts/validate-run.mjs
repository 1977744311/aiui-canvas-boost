import { strict as assert } from 'node:assert'
import { summarize } from './metrics.mjs'

const workloads = ['lines96', 'lines384', 'mesh1536', 'mesh6144']

/** Require complete balanced runs. Never pool different measurement clocks. */
export function validate(rows, paired = false) {
  assert.ok(Array.isArray(rows) && rows.length, 'No measurements')
  assert.equal(new Set(rows.map(row => row.source)).size, 1, 'Use one clock source')
  assert.ok(['timeline', 'layer', 'swap'].includes(rows[0].source), 'Unknown source')
  const orders = new Map()
  for (const r of rows) {
    const match = /^(ABBA|BAAB)-(\d\d)$/.exec(r.run)
    assert.ok(match, 'Unknown run ID')
    const [, order, suffix] = match
    const i = Number(suffix) - 1
    assert.ok(i >= 0 && i < 16, 'Invalid stage index')
    const w = Math.floor(i / 4)
    assert.equal(r.scene, workloads[order === 'ABBA' ? w : 3 - w], 'Incorrect scene order')
    assert.equal(r.mode, order[i % 4] === 'A' ? 'direct' : 'buffered', 'Incorrect mode order')
    if (!orders.has(order)) orders.set(order, new Set())
    const seen = orders.get(order)
    assert.ok(!seen.has(i), 'Duplicate stage ' + r.run)
    seen.add(i)
    assert.equal(r.appGapsUs.length, r.appFrames)
    assert.ok(r.appGapsUs.every(n => Number.isSafeInteger(n) && n > 0))
    assert.equal(r.appGapsUs.reduce((a, b) => a + b, 0) * 1000, r.appNs)
    assert.ok(r.appNs >= 7e9 && r.appNs <= 8e9, 'Incomplete submission interval')
    const s = summarize(r.gapsNs)
    assert.ok(s.seconds >= 7 && s.seconds <= 8, 'Incomplete system interval')
  }
  for (const stages of orders.values()) assert.equal(stages.size, 16, 'Expected 16 stages per run')
  if (paired) assert.equal(orders.size, 2, 'Requires both ABBA and BAAB')
  return rows
}
