import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const roots = process.argv.slice(2)
if (![4, 7].includes(roots.length)) throw new Error('Pass report directories: switch mono3d poses pixels [AA BA BB]')
const results = {}
const scenes = ['lines96', 'lines384', 'mesh1536', 'mesh6144']
const hash = data => createHash('sha256').update(data).digest('hex')
for (const [i, root] of roots.entries()) {
  const name = ['switch', 'mono3d', 'poses'][i] || 'pixels'
  const order = ['AB', 'AA', 'BA', 'BB'][i - 3]
  const meta = JSON.parse(readFileSync(join(root, 'last-run.json')))
  const {engineBuild,wasmSha256} = meta.runtimeLocks[0]
  const scenario = meta.scenarios.find(s => s.id === name)
  assert.ok(meta.ok && scenario.ok && meta.net.fetchCalls === 0 && meta.net.passed.length === 0, name)
  if (!i) Object.assign(results, {engineBuild, wasmSha256})
  assert.equal(engineBuild, results.engineBuild)
  assert.equal(wasmSha256, results.wasmSha256)
  const log = readFileSync(join(root, name, 'engine.log'), 'utf8')
  const summary = {steps: scenario.steps.length, screenshots: scenario.shots.length}
  if (i < 4) results[name] = summary
  else {
    results.controls ||= {}
    results.controls[order] = summary
  }
  if (name === 'mono3d') {
    assert.match(log, /CB_DONE ABBA/)
    assert.doesNotMatch(log, /CB_ABORT/)
    const starts = [...log.matchAll(/CB_START (\d+) (\w+) (\w+)/g)]
    const ends = [...log.matchAll(/CB_END (\d+) (\d+)/g)]
    const sampled = Array.from({ length: 16 }, () => [])
    for (const [, text] of log.matchAll(/CB_US (.*)$/gm)) {
      const [stage, offset, times] = JSON.parse(text)
      assert.equal(sampled[stage].length, offset, 'Missing or duplicated application timestamps')
      sampled[stage].push(...times)
    }
    assert.equal(starts.length, 16)
    assert.equal(ends.length, 16)
    summary.completed = starts.map(([, idx, scene, mode], index) => {
      assert.equal(Number(idx), index)
      assert.equal(ends[index][1], idx)
      assert.equal(scene, scenes[index >> 2])
      assert.equal(mode, 'ABBA'[index % 4] === 'A' ? 'direct' : 'buffered')
      const submits = Number(ends[index][2])
      assert.equal(sampled[index].length, submits)
      assert.ok(sampled[index].every((t, i, list) =>
        Number.isInteger(t) && t >= 0 && (!i || t > list[i - 1])))
      return { scene, mode, submits }
    })
  }
  if (name === 'poses') {
    const events = [...log.matchAll(/CB_STILL (\d+) (\w+) (\w+) ([.0-9]+)/g)]
    assert.equal(events.length, 64)
    const image = n => readFileSync(join(root, name, 'pose-' + n + '.png'))
    summary.pairs = []
    for (let id = 0; id < 64; id += 2) {
      const [, a, s, m, t] = events[id]
      const [, b, u, v, w] = events[id + 1]
      assert.deepEqual([Number(a),Number(b),s,u,m,v,t], [id,id+1,scenes[id >> 4],s,'direct','buffered',w])
      const direct = hash(image(id)), buffered = hash(image(id+1))
      summary.pairs.push({ scene: s, seconds: Number(t), direct, buffered })
    }
    assert.equal(new Set(summary.pairs.map(p => p.direct)).size, 32, 'Repeated direct images')
    summary.identical = summary.pairs.filter(p => p.direct === p.buffered).length
  }
  if (name === 'pixels') {
    const samples = [...log.matchAll(/CB_PIXEL (\w+) (\d+) (\d+) (\d+)/g)]
    assert.equal(samples.length, 64)
    summary.differentPixels = {}
    for (const s of scenes) {
      const counts = samples.filter(m => m[1] === s).map((m, i) => {
        assert.equal(Number(m[2]), i+1)
        assert.ok(Number(m[3]) >= 1000)
        return Number(m[4])
      })
      assert.equal(counts.length, 16)
      summary.differentPixels[s] = {first: counts.slice(0,8), repeat: counts.slice(8)}
    }
    for (const key of ['first', 'repeat']) {
      const n = Object.values(summary.differentPixels).flatMap(s => s[key])
      summary[key] = {identical: n.filter(x => !x).length, differences: n.reduce((a,b) => a+b,0)}
    }
    assert.ok(log.includes('CB_PIXEL_DONE 64 ' + summary.first.differences + ' ' + summary.repeat.differences + ' ' + order))
  }
}
console.log(JSON.stringify(results, null, 2))
