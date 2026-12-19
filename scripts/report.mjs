import { validate } from './validate-run.mjs'
import { readFileSync, existsSync } from 'node:fs'
import { combine } from './metrics.mjs'

const data = name => JSON.parse(readFileSync(new URL('../reports/data/' + name + '.json', import.meta.url)))
const fmt = n => n.toFixed(2)
function print(label, rows) {
  const s = combine(rows)
  console.log('| ' + [label, s.intervals, fmt(s.seconds), fmt(s.submit), fmt(s.fps),
    s.clash ? fmt(s.clash.fps) : '—', fmt(s.p95), fmt(s.low), s.over100].join(' | ') + ' |')
}

const header = '\n| 组别 | 显示间隔数 | 显示秒数 | 应用 FPS | 显示 FPS | 交锋显示 FPS | P95 ms | 1% low | 超过 100 ms |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|'
const menu = data('menu'), games = data('matches')
const labels = {
  oldA: '原样', swapA: '只换 3D', rafA: '新 3D + rAF 直绘',
  oldBufferA: '旧 3D + rAF 与双缓冲', portA: '新 3D + rAF 与双缓冲', portB: '反序复测'
}
console.log('# 逐组复算\n\n运行 \`npm run --silent report\` 生成。表内 FPS 按总帧间隔数除以总时长计算。1% low 为本行合并后的最慢 1% 间隔对应的帧率。\n\n## 七侠旧首页 · 历史数据')
console.log(header)
for (const row of menu) print(labels[row.run], [row])
console.log('\n## 双人对战 · 历史数据')
console.log(header)
const names = { before: '优化前', first: '首轮', repeat: '复测', warm: '热机', solo: '独立启动' }
for (const run in names) print(names[run], games.filter(row => row.run === run))
print('优化后合计', games.filter(row => row.run !== 'before'))
console.log('\n### 分场')
console.log(header)
const scenes = { Cat: '双老猫 · 全彩', Sheep: '双绵绵 · 全彩', CatMono: '双老猫 · 单绿', SheepMono: '双绵绵 · 单绿' }
for (const row of games) print(names[row.run] + ' · ' + scenes[row.scene], [row])
for (const [file, model, source] of [
  ['mono3d-rg', 'RG', 'timeline'],
  ['mono3d-rg2', 'RG 2', 'timeline'],
  ['mono3d-rg2-swap', 'RG 2', 'swap']
]) {
  if (!existsSync(new URL('../reports/data/' + file + '.json', import.meta.url))) continue
  const rows = validate(data(file), true)
  const swap = source === 'swap'
  const title = swap ? '窗口交换' : '系统合成'
  console.log('\n## Mono3D · ' + model + ' · ' + title)
  if (swap) console.log('\n仅计 SwapBuffers，不参与系统合成统计。')
  const head = '\n| 组别 | 间隔数 | 秒数 | 应用 FPS | ' + title + ' FPS | P95 ms | 1% low | 超过 100 ms |\n|---|---:|---:|---:|---:|---:|---:|---:|'
  function table(label, group) {
    const s = combine(group)
    console.log('| ' + [label, s.intervals, fmt(s.seconds), fmt(s.submit), fmt(s.fps),
      fmt(s.p95), fmt(s.low), s.over100].join(' | ') + ' |')
  }
  if (!rows.every(r => r.source === source)) throw new Error('Mixed measurement sources')
  console.log('\n每格为直绘 → 双缓冲，单位 FPS。两轮合并按间隔总数除以总时长。')
  console.log('\n| 场景 | 首轮 ABBA | 反序 BAAB | 合并 | 变化 |')
  console.log('|---|---:|---:|---:|---:|')
  for (const scene of new Set(rows.map(r => r.scene))) {
    const values = ['ABBA', 'BAAB', ''].map(order => ['direct', 'buffered'].map(mode =>
      combine(rows.filter(r => r.run.startsWith(order) && r.scene === scene && r.mode === mode)).fps))
    const [a, b] = values[2]
    console.log('| ' + [scene, ...values.map(pair => pair.map(fmt).join(' → ')), fmt((b/a-1)*100) + '%'].join(' | ') + ' |')
  }
  console.log(head)
  for (const scene of new Set(rows.map(r => r.scene))) {
    for (const mode of ['direct', 'buffered']) {
      table(scene + ' · ' + mode, rows.filter(r => r.scene === scene && r.mode === mode))
    }
  }
  console.log('\n### ' + model + ' · ' + title + ' · 分段')
  console.log(head)
  for (const row of rows) table(row.run + ' · ' + row.scene + ' · ' + row.mode, [row])
}
