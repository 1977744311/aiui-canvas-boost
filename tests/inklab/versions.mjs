export default {
  id:'versions',title:'Before and after, two fixed poses per workload',
  build(){
    const logged=text=>(window.__inklab_engineLog || []).some(row=>row.text.includes(text))
    const steps=[{wait:1400},{expect:()=>logged('BV_READY ABBA') || 'Not ready'}]
    for(let n=0;n<24;n++){
      steps.push({press:n?'Enter':'ArrowDown'}, {wait:1200},
        {expect:()=>logged('BV_STILL '+n+' ')&&!logged('BV_ABORT') || 'Missing pose '+n},
        {shot:'pose-'+n})
    }
    return steps
  }
}
