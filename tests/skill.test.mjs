import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const skill = join(root, 'skills/aiui-canvas-boost')
const read = path => readFileSync(path, 'utf8')

test('standalone skill installs an exact copy without network, collisions or overwrites', t => {
  const dir = mkdtempSync(join(tmpdir(), 'canvas boost '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const install = () => spawnSync(process.execPath, [join(skill, 'scripts/install.mjs'), dir], { cwd: dir })
  assert.equal(install().status, 0)
  assert.equal(install().status, 0)
  const dest = join(dir, 'canvas-boost.js')
  assert.equal(read(dest), read(join(root, 'canvas-boost.js')))
  assert.equal(read(join(dir, 'canvas-boost.LICENSE')), read(join(root, 'LICENSE')))
  writeFileSync(dest, 'local changes')
  assert.notEqual(install().status, 0)
  assert.equal(read(dest), 'local changes')
  assert.equal(readdirSync(dir).length, 2)
})

test('the demo runs the public library', () => {
  for (const file of ['canvas-boost.js', 'LICENSE']) {
    assert.equal(read(join(root, 'examples/demo', file)), read(join(root, file)))
  }
})

test('optional layer module is explicitly installed and synchronized', t => {
  const dir = mkdtempSync(join(tmpdir(), 'canvas layers '))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const result = spawnSync(process.execPath, [join(skill,'scripts/install.mjs'),dir,'--layers'])
  assert.equal(result.status,0)
  assert.equal(read(join(dir,'canvas-layers.js')),read(join(root,'canvas-layers.js')))
})

test('all optional modules install together and remain idempotent', t => {
  const dir = mkdtempSync(join(tmpdir(), 'canvas extras '))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const install=()=>spawnSync(process.execPath,[join(skill,'scripts/install.mjs'),dir,'--layers','--lines'])
  assert.equal(install().status,0)
  assert.equal(install().status,0)
  for(const file of ['canvas-trace.ts','canvas-layers.js','canvas-lines.js','canvas-boost.js']) {
    assert.equal(read(join(dir,file)),read(join(root,file)))
  }
})
