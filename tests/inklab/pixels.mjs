export default {
  id: 'pixels', title: 'Measure two rounds of in-app pixel reads',
  build() {
    return [{ wait: 12000 }, {shot: 'comparison'},
      {expect: () => (window.__inklab_engineLog || []).some(row =>
        /CB_PIXEL_DONE 64 \d+ \d+ [AB]{2}$/.test(row.text)) || 'Missing foreground readback results'}]
  }
}
