import { mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const [command, out, order] = process.argv.slice(2)
if (!['demo', 'bench', 'pixels', 'poses'].includes(command)) throw new Error('Use demo, bench, pixels or poses')
if (order != null && (command !== 'pixels' || !/^[AB]{2}$/.test(order))) throw new Error('Pixel order: AA, AB, BA or BB')
const target = resolve(out || join(root, 'dist', command))
if (existsSync(target)) throw new Error('Choose a new output directory: ' + target)
const source = ['poses', 'pixels'].includes(command) ? 'benchmarks/pixels' : command === 'bench' ? 'benchmarks/app' : 'examples/demo'
function copy(from, to) {
  const dest = join(target, to)
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(join(root, from), dest)
}
// Only the runtime, its licenses and declared fixture inputs enter the generated project.
for (const file of ['canvas-boost.js', 'LICENSE']) copy(file, file)
for (const file of ['AGENTS.md', 'app.js', 'app.json']) copy(source + '/' + file, file)
const page = 'pages/index/index.ink'
copy(command === 'poses' ? 'tests/inklab/poses.ink' : source + '/' + page, page)
if (order) {
  const entry = join(target, page)
  const input = readFileSync(entry, 'utf8')
  writeFileSync(entry, input.replace("const order = 'AB'", "const order = '" + order + "'"))
}
if (command !== 'demo') {
  copy('benchmarks/scenes.js', 'scenes.js')
  const files = readFileSync(join(root, 'benchmarks/mono3d.sha256'), 'utf8').trim().split('\n')
  for (const line of files) {
    const match = /^([a-f0-9]{64})  (LICENSE|(?:lib|assets|examples)\/[a-z0-9-]+\.(?:wasm|js))$/.exec(line.trim())
    if (!match) throw new Error('Invalid vendor manifest')
    const path = 'mono3d/' + match[2]
    copy('benchmarks/' + path, path)
  }
}
console.log(target)
