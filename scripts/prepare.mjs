import { cpSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const [command, out] = process.argv.slice(2)
if (!['demo', 'bench', 'pixels', 'poses'].includes(command)) throw new Error('Use demo, bench, pixels or poses')
const target = resolve(out || join(root, 'dist', command))
if (existsSync(target)) throw new Error('Choose a new output directory: ' + target)
mkdirSync(target, { recursive: true })
const bench = command !== 'demo'
const source = ['poses','pixels'].includes(command) ? 'benchmarks/pixels' : bench ? 'benchmarks/app' : 'examples/demo'
cpSync(join(root, source), target, {
  recursive: true, filter: src => !/[/\\](\.|e2e$)/.test(src.slice(root.length))
})
if (command === 'poses') copyFileSync(join(root, 'tests/inklab/poses.ink'), join(target, 'pages/index/index.ink'))
if (bench) copyFileSync(join(root, 'benchmarks/scenes.js'), join(target, 'scenes.js'))
if (bench) cpSync(join(root, 'benchmarks/mono3d'), join(target, 'mono3d'), { recursive: true })
for (const file of ['canvas-boost.js', 'LICENSE']) copyFileSync(join(root, file), join(target, file))
console.log(target)
