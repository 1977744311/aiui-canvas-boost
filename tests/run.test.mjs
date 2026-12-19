import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../scripts/validate-run.mjs'

function fixture() {
  const scenes = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
  return ['ABBA','BAAB'].flatMap((order, pass) => Array.from({length: 16}, (_, i) => ({
    run: order + '-' + String(i + 1).padStart(2, '0'),
    scene: scenes[pass ? 3 - Math.floor(i/4) : Math.floor(i/4)],
    mode: order[i % 4] === 'A' ? 'direct' : 'buffered',
    source: 'timeline', appGapsUs: Array(79).fill(100_000), appFrames: 79,
    appNs: 7_900_000_000, gapsNs: Array(79).fill(100_000_000)
  })))
}

test('requires equal exposure to both paths in each run', () => {
  const rows = fixture()
  assert.equal(validate(rows, true).length, 32)
  assert.equal(validate(rows.slice(16)).length, 16)
  assert.throws(() => validate(rows.slice(16), true), /both ABBA and BAAB/)
  assert.throws(() => validate(rows.slice(1)), /16 stages/)
  assert.throws(() => validate([...rows, rows[2]]), /Duplicate/)
})

test('rejects mixed clocks, truncated arrays and wrong order', () => {
  for (const patch of [{ source: 'swap' }, { appFrames: 20 }, { appNs: 8e9 },
                       { gapsNs: [1000] }, { scene: 'mesh6144' }, { mode: 'buffered' }]) {
    const rows = fixture()
    Object.assign(rows[0], patch)
    assert.throws(() => validate(rows))
  }
})
