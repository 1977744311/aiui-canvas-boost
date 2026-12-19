export default {
  id: 'mono3d',
  title: 'Four workloads, two paths',
  build() {
    const logged = text => (window.__inklab_engineLog || []).some(x => x.text.includes(text))
    const watch = [
      {wait: 1100}, {expect: () => logged('CB_READY ABBA') || 'No bench ready event'},
      {press: 'ArrowDown'}, {wait: 400}, {expect: () => logged('CB_READY BAAB') || 'Switch failed'},
      {press: 'ArrowDown'}, {wait: 400}, {activate: true}, {wait: 3800}
    ]
    for (let i = 0; i < 16; i++) {
      watch.push({wait: 5000})
      if (i % 4 < 2) watch.push({shot: 'stage-' + i})
      watch.push({wait: 7100})
    }
    return [...watch, {wait: 5000}, {shot: 'completed'},
      {expect: () => logged('CB_DONE ABBA') && !logged('CB_ABORT') || 'Incomplete ABBA'}]
  }
}
