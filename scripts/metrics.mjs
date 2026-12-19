import assert from 'node:assert/strict'

export function summarize(gaps) {
  assert.ok(gaps.length > 0 && gaps.every(n => Number.isSafeInteger(n) && n > 0), 'Invalid intervals')
  const sorted = [...gaps].sort((a, b) => a - b)
  const n = sorted.length, slow = Math.ceil(n / 100)
  const sum = values => values.reduce((a, b) => a + b, 0)
  const ns = sum(gaps)
  assert.ok(Number.isSafeInteger(ns))
  return {
    intervals: n, seconds: ns / 1e9, fps: n * 1e9 / ns,
    p95: sorted[Math.ceil(n * .95) - 1] / 1e6,
    low: slow * 1e9 / sum(sorted.slice(-slow)),
    over100: sorted.filter(g => g > 1e8).length
  }
}

// Ranges are offsets into the gap list, never a pair of wall-clock timestamps.
export function clashes({ clashes, gapsNs }) {
  let end = 0
  return clashes.flatMap(([a, b]) => {
    assert.ok(Number.isInteger(a) && Number.isInteger(b) && a >= end && a < b && b <= gapsNs.length)
    end = b
    return gapsNs.slice(a, b)
  })
}

export function combine(rows) {
  const gaps = rows.flatMap(row => row.gapsNs)
  const value = summarize(gaps)
  if (rows[0].clashes) value.clash = summarize(rows.flatMap(clashes))
  if (rows.every(r => r.appNs && r.appFrames)) {
    const frames = rows.reduce((sum, row) => sum + row.appFrames, 0)
    const elapsed = rows.reduce((sum, row) => sum + row.appNs, 0)
    value.submit = frames * 1e9 / elapsed
  }
  return value
}
