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
if (existsSync(new URL('../reports/data/mono3d.json', import.meta.url))) {
  const rows = data('mono3d')
  console.log('\n## Mono3D · 独立对照')
  console.log(header)
  for (const scene of new Set(rows.map(r => r.scene))) {
    for (const mode of new Set(rows.map(r => r.mode))) {
      print(scene + ' · ' + mode, rows.filter(r => r.scene === scene && r.mode === mode))
    }
  }
  console.log('\n### 分段')
  console.log(header)
  for (const row of rows) print(row.run + ' · ' + row.scene + ' · ' + row.mode, [row])
}
