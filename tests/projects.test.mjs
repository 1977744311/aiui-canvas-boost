import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = name => readFileSync(name, 'utf8')
const run = (...args) => spawnSync(process.execPath, [join(root, 'scripts/prepare.mjs'), ...args])

test('standalone projects have closed imports and include only app files', t => {
  const temp = mkdtempSync(join(tmpdir(), 'canvas boost '))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  for (const command of ['demo', 'bench', 'pixels', 'poses']) {
    const target = join(temp, command)
    assert.equal(run(command, target).status, 0)
    assert.notEqual(run(command, target).status, 0)
    const files = readdirSync(target, { recursive: true })
    assert.ok(files.includes('AGENTS.md'))
    assert.ok(files.includes('LICENSE'))
    assert.equal(files.includes(join('mono3d','LICENSE')), command !== 'demo')
    assert.equal(read(join(target, 'canvas-boost.js')), read(join(root, 'canvas-boost.js')))
    const app = JSON.parse(read(join(target, 'app.json')))
    assert.deepEqual(app.permissions, [])
    const entry = read(join(target, app.pages[0] + '.ink'))
    assert.equal(JSON.parse(entry.match(/<script def>([^<]+)<\/script>/)[1]).navigationBarTitleText, app.agentName)
    for (const file of files) {
      assert.doesNotMatch(file, /(^|[\\/])(\.|e2e|tests|node_modules)/)
      if (!/\.(js|ink)$/.test(file)) continue
      const path = join(target, file)
      for (const [, spec] of read(path).matchAll(/from ['"]([^'"]+)['"]/g)) {
        if (spec === 'wx') continue
        const module = resolve(dirname(path), spec)
        assert.ok(module.startsWith(target))
        assert.ok(readFileSync(module).length)
      }
    }
  }
  assert.notEqual(run('pixels', join(temp, 'bad'), 'BC').status, 0)
  for (const order of ['AB','BA','AA','BB']) {
    const dir = join(temp, order)
    assert.equal(run('pixels', dir, order).status, 0)
    assert.ok(read(join(dir, 'pages/index/index.ink')).includes("const order = '" + order + "'"))
  }
})
