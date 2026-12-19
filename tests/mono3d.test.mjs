import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createOrbit } from '../benchmarks/mono3d/examples/orbit.js'
import { makeScene } from '../benchmarks/scenes.js'

test('Mono3D Wasm renders both levels of detail at 480 × 352; repeated time is deterministic', async () => {
  const bytes = readFileSync(new URL('../benchmarks/mono3d/assets/mono3d.wasm', import.meta.url))
  const orbit = await createOrbit(bytes)
  assert.deepEqual(orbit.triangles, [6144, 1536])
  assert.equal(orbit.pixels.length, 480 * 352 * 4)
  function frame(lean, t) {
    const pixels = orbit.draw(t, lean)
    assert.ok(pixels > 1000)
    return orbit.pixels.slice()
  }
  const a = frame(false, 0)
  assert.ok(!Buffer.from(frame(true, 0)).equals(a))
  assert.ok(!Buffer.from(frame(false, .37)).equals(a))
  assert.ok(Buffer.from(frame(false, 0)).equals(a))
})

test('native workload binds its painter to each rotating canvas', () => {
  for (const segments of [96, 384]) {
    const draw = makeScene('lines' + segments)
    function create() {
      return {
        n: 0, save() {}, restore() {}, beginPath() {}, clearRect() {},
        moveTo() {}, lineTo() {}, stroke() { this.n++ }
      }
    }
    const a = create(), b = create()
    draw(a, 0, 0)
    draw(b, 0, .37)
    draw(a, 0, .92)
    assert.deepEqual([a.n, b.n], [2 * segments, segments])
  }
})
