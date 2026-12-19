import { cpSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const [command, out] = process.argv.slice(2)
if (!['demo', 'bench'].includes(command)) throw new Error('Use demo or bench')
const target = resolve(out || join(root, 'dist', command))
if (existsSync(target)) throw new Error('Choose a new output directory: ' + target)
mkdirSync(target, { recursive: true })
const bench = command === 'bench'
cpSync(join(root, bench ? 'benchmarks/app' : 'examples/demo'), target, {
  recursive: true, filter: src => !/[/\\](\.|e2e$)/.test(src.slice(root.length))
})
if (bench) cpSync(join(root, 'benchmarks/mono3d'), join(target, 'mono3d'), { recursive: true })
for (const file of ['canvas-boost.js', 'LICENSE']) copyFileSync(join(root, file), join(target, file))
console.log(target)
