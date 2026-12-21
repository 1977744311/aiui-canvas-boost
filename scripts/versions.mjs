// Compare released modules and the current checkout inside one local AIX package.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { languageArgs } from './language.mjs'
import { localizeProject } from './project-language.mjs'
const root = fileURLToPath(new URL('../', import.meta.url))
const {args, lang} = languageArgs()
const stress = args.includes('--stress')
const target = resolve(args.find(x => x !== '--stress') || (stress ? 'dist/stress' : 'dist/versions'))
function frozen(tag, path, hash) {
  const source = execFileSync('git', ['show', tag + ':' + path], {cwd:root})
  if (createHash('sha256').update(source).digest('hex') !== hash) throw Error('Incorrect source at ' + tag + ':' + path)
  return source
}
const files = {
  'baseline.js': frozen('v0.1.0','canvas-boost.js','06861f1e6be713c0158eadc404c45b282df5fef6ecfe4594b32ded5d9076049c'),
  'scheduler.js': frozen('v0.2.0','canvas-boost.js','083fbcf4aaf702956631fc61c3391fe95ec2f950ee918d36ed537663f75917eb'),
  'layers3.js': frozen('v0.3.0','canvas-layers.js','388990688ea5f183161cf09f33b420415026959bab4d42e3e20c201a9e7c4bac'),
  'pages/index/index.ink': readFileSync(join(root,'benchmarks/versions/index.ink')),
  'workload.js': readFileSync(join(root,'benchmarks/versions/workload.js')),
  'app.js': readFileSync(join(root,'benchmarks/app/app.js')),
  'AGENTS.md': readFileSync(join(root,'benchmarks/versions/AGENTS.md'))
}
if (!files['scheduler.js'].equals(execFileSync('git',['show','v0.3.0:canvas-boost.js'],{cwd:root}))) throw Error('Unexpected 0.3 core')
for (const name of ['canvas-boost.js','canvas-layers.js','canvas-lines.js','canvas-trace.ts','LICENSE']) {
  files[name] = readFileSync(join(root,name))
}
for (const line of readFileSync(join(root,'benchmarks/mono3d.sha256'),'utf8').trim().split('\n')) {
  const [hash, path] = line.split('  ')
  if (path.endsWith('.wasm')) continue
  const value = readFileSync(join(root,'benchmarks/mono3d',path))
  if (createHash('sha256').update(value).digest('hex') !== hash) throw Error(path)
  files['mono3d/'+path] = value
}
if (stress) files['workload.js'] = files['workload.js'].toString().replace('const stress = false','const stress = true')
const app = JSON.parse(readFileSync(join(root,'benchmarks/app/app.json')))
app.agentName = app.window.navigationBarTitleText = 'Boost Lab'
app.agentDesc = '对照相同场景在各版 Canvas Boost 上的帧率和画面。'
files['app.json'] = JSON.stringify(app, null, 2)
localizeProject(files, 'versions', lang)
mkdirSync(resolve(target,'..'),{recursive:true})
mkdirSync(target)
for (const [path, value] of Object.entries(files)) {
  const dest = join(target,path)
  mkdirSync(resolve(dest,'..'),{recursive:true})
  writeFileSync(dest,value,{flag:'wx'})
}
console.log(target)
