import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {languageArgs} from '../scripts/language.mjs'
import {localizeProject} from '../scripts/project-language.mjs'
import {table} from '../scripts/version-report.mjs'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(path,'utf8')
const run = (name,...args) => execFileSync(process.execPath,['scripts/'+name+'.mjs',...args],{cwd:root,encoding:'utf8'})

test('generation keeps positional flags intact and rejects ambiguous language selections', () => {
  assert.deepEqual(languageArgs(['pixels','out','BA']), {lang:'zh-CN',args:['pixels','out','BA']})
  assert.deepEqual(languageArgs(['--lang=en','out','--stress']), {lang:'en',args:['out','--stress']})
  assert.equal(languageArgs(['--lang=zh']).lang,'zh-CN')
  for(const args of [['--lang='],['--lang=fr'],['--lang','en'],['--lang=en','--lang=zh-CN']]){
    assert.throws(()=>languageArgs(args),/--lang/)
  }
})

test('English project generation changes labels, not scheduling, inputs, log markers or the SDK', t => {
  const out = mkdtempSync(join(tmpdir(),'canvas boost translation '))
  t.after(()=>rmSync(out,{recursive:true,force:true}))
  const page = 'pages/index/index.ink'
  const mask = text => text.replace(/(['"])([^'"\n]+)\1/g, (match,quote,value) =>
    quote === '"' || /\p{Script=Han}/u.test(value) ? '<label>' : match)
  for(const kind of ['demo','bench','pixels','poses']){
    const en=join(out,kind+'-en'), zh=join(out,kind+'-zh')
    const extra=kind==='pixels'?['BA']:[]
    run('prepare',kind,en,'--lang=en',...extra)
    run('prepare',kind,zh,...extra)
    const original=read(join(zh,page)), localized=read(join(en,page))
    assert.equal(mask(localized),mask(original),kind)
    if(kind==='pixels')assert.match(localized,/const order = 'BA'/)
    if(kind==='demo')assert.match(localized,/Tap to switch/)
    const app=JSON.parse(read(join(en,'app.json')))
    const manifest=read(join(en,'AGENTS.md'))
    assert.ok(manifest.includes(app.agentDesc))
    assert.deepEqual(app.permissions,[])
    assert.doesNotMatch(manifest+localized+JSON.stringify(app),/\p{Script=Han}/u)
    assert.equal(read(join(en,'canvas-boost.js')),read(new URL('canvas-boost.js',root)))
  }
})

test('localizing the version harness preserves the workload and fixed-pose page', () => {
  const page='pages/index/index.ink'
  const original=read(new URL('benchmarks/versions/index.ink',root))
  const files={
    'app.json':JSON.stringify({agentName:'Boost Lab'}),
    'AGENTS.md':read(new URL('benchmarks/versions/AGENTS.md',root)),
    [page]:original,
    'workload.js':read(new URL('benchmarks/versions/workload.js',root))
  }
  const workload=files['workload.js']
  localizeProject(files,'versions','en')
  assert.equal(files[page],original)
  assert.equal(files['workload.js'],workload)
  assert.ok(files['AGENTS.md'].includes(JSON.parse(files['app.json']).agentDesc))
  assert.doesNotMatch(files['AGENTS.md'],/\p{Script=Han}/u)
})

test('generated reports preserve the same order, samples and metrics in both languages', () => {
  const numericRows = text => text.split('\n').filter(line=>line.startsWith('| ') && /\d/.test(line))
    .map(line=>line.split('|').slice(2).join('|')).filter(row=>/\d/.test(row) && !/P95|1% low/.test(row))
  for(const name of ['report','version-report']){
    const zh=run(name), en=run(name,'--lang=en')
    assert.equal(zh,run(name,'--lang=zh-CN'))
    assert.ok(numericRows(zh).length>30)
    assert.deepEqual(numericRows(en),numericRows(zh))
    assert.doesNotMatch(en.replaceAll('简体中文',''),/\p{Script=Han}/u)
  }
  const rows=JSON.parse(read(new URL('reports/data/versions-rg2-stress.json',root)))
  assert.match(table(rows,true,'en'),/Early submit, 4,096 lines \| 0\.4\.0 \| 40\.07 → 37\.54 \| -6\.31%/)
  assert.throws(()=>table(rows.slice(1),true,'en'))
})
