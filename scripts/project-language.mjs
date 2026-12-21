// Translate the named templates on the desktop. No runtime dictionaries or
// extra drawing calls are shipped to the glasses. Keep log markers untouched.
const descriptions = {
  demo: 'Tap to switch between direct drawing and double buffering. Compare submission rates for the same animation.',
  bench: 'Compare direct drawing and double buffering with four rotating rings on one pair of glasses.',
  pixels: 'Compare pixels from two rendering paths across four fixed scenes.',
  poses: 'Compare fixed poses with direct drawing and double buffering.',
  versions: 'Compare the same scenes across versions of Canvas Boost.'
}
const labels = new Map([
  ['双缓冲', 'Buffered'], ['直绘', 'Direct'], ['直绘 · 回退', 'Direct · Fallback'],
  ['提交 ', 'Submit '], ['轻点切换', 'Tap to switch'],
  ['正在准备四环场景', 'Preparing four rings'],
  ['轻点开始   ·   滑动换序   ·   约 3 分 20 秒', 'Tap to start · Swipe to reorder · 3m 20s'],
  ['即将开始   /   ', 'Starting   /   '],
  ['请保持前台，结束后轻点可再测', 'Keep this page open. Tap to repeat when done.'],
  ['完成 16 段   ·   下轮 ', '16 complete   ·   Next '],
  ['末组提交 FPS   ', 'Final submission FPS   '],
  ['A    直绘', 'A    Direct'], ['B    双缓冲', 'B    Buffered'],
  ['本轮无效', 'Invalid run'], ['已切到后台，轻点重测', 'Page hidden. Tap to retry.'],
  ['请检查运行时与日志', 'Check the runtime and logs.'],
  ['检查失败 · ', 'Check failed · '], ['首轮 ', 'First '], [' px   ·   重复 ', ' px   ·   Repeat ']
])

export function localizeProject(files, kind, lang) {
  if (lang !== 'en') return
  const app = JSON.parse(files['app.json'])
  app.agentDesc = descriptions[kind]
  files['app.json'] = JSON.stringify(app, null, 2) + '\n'
  files['AGENTS.md'] = files['AGENTS.md'].toString()
    .replace('工具', 'Tools')
    .replace(/(\*\*Summary\*\*: ).+/, (_, prefix) => prefix + app.agentDesc)
    .replace('「打开 ' + app.agentName + '」', '“Open ' + app.agentName + '”')
  const page = 'pages/index/index.ink'
  files[page] = files[page].toString().replace(/'([^'\n]*\p{Script=Han}[^'\n]*)'/gu, (_, text) => {
    if (!labels.has(text)) throw new Error('Missing English label in ' + kind + ': ' + text)
    return JSON.stringify(labels.get(text))
  })
}
