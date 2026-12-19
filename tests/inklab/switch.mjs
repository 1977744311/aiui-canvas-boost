export default {
  id: 'switch', title: 'Toggle direct and buffered',
  build({view}) {
    return [
      {wait: 2300}, {shot: 'buffered'},
      {activate: true}, {wait: 2300}, {shot: 'direct'},
      {activate: true}, {wait: 2300}, {shot: 'buffered-again'},
      {expect: () => view.isRunning() || 'Engine stopped'}
    ]
  }
}
