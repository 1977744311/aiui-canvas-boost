import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, realpathSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const bytes = path => readFileSync(resolve(root, path))
const read = path => bytes(path).toString()
function same(source, target) {
  assert.ok(bytes(source).equals(bytes(target)), 'Out of sync: ' + target)
}

for (const path of ['examples/demo/canvas-boost.js', 'skills/aiui-canvas-boost/assets/canvas-boost.js']) {
  same('canvas-boost.js', path)
}
for (const dir of ['examples/demo', 'skills/aiui-canvas-boost']) same('LICENSE', dir + '/LICENSE')

for (const line of read('benchmarks/mono3d.sha256').trim().split('\n')) {
  const [expected, name] = line.split('  ')
  const sha = createHash('sha256').update(bytes('benchmarks/mono3d/' + name)).digest('hex')
  assert.equal(sha, expected, name)
}
const report = execFileSync(process.execPath, ['scripts/report.mjs'], { cwd: root, encoding: 'utf8' })
assert.equal(report, read('reports/results.md'), 'Regenerate with node scripts/report.mjs > reports/results.md')
for (const file of ['README.md', 'docs/api.md', 'benchmarks/README.md', 'reports/history.md', 'reports/inklab.md',
                    'skills/aiui-canvas-boost/SKILL.md']) {
  for (const [, link] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https:|^#/.test(link)) continue
    const path = resolve(root, dirname(file), link.split('#')[0])
    assert.ok(existsSync(path) && realpathSync(path).startsWith(root), file + ' -> ' + link)
  }
}
console.log('OK · synchronized copies, upstream files, reports and local links')
