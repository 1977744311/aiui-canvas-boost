export default {
  id: 'poses', title: 'Fixed poses without in-app readback',
  build() {
    const steps = [{wait: 1500}]
    for (let i = 0; i < 64; i++) {
      if (i) steps.push({activate: true}, {wait: 580})
      steps.push({expect: () => (window.__inklab_engineLog || []).some(r => r.text.includes('CB_STILL ' + i + ' ')) || 'Not ready ' + i})
      steps.push({shot: 'pose-' + i})
    }
    return steps
  }
}
