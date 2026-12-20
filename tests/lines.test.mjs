import test from 'node:test'
import assert from 'node:assert/strict'
import { createLineBatch } from '../canvas-lines.js'

function drawing() {
  const strokes = []
  let path
  return { strokes, beginPath(){path=[]}, moveTo(x,y){path.push(x,y)}, lineTo(x,y){path.push(x,y)}, stroke(){strokes.push(path)} }
}
test('line batches preserve order, typed-array offsets and oversized fallback', () => {
  const ctx=drawing()
  const batch=createLineBatch({capacity:1,trace(c,points,n){
    assert.equal(points.byteOffset,0)
    for(let i=0;i<n;i+=4){c.moveTo(points[i],points[i+1]);c.lineTo(points[i+2],points[i+3])}
  }})
  const a=[1,2,3,4,5,6,7,8]
  batch.stroke(ctx,a,4)
  batch.stroke(ctx,new Float64Array(a).subarray(4))
  batch.stroke(ctx,a)
  batch.stroke(ctx,[])
  assert.deepEqual(ctx.strokes,[a.slice(0,4),a.slice(4),a])
  assert.equal(batch.getStats().fast,2)
  assert.equal(batch.getStats().plain,1)
  for(const n of [-1,1,9,12]) assert.throws(()=>batch.stroke(ctx,a,n),RangeError)
})
test('failed adapter clears the partial path, completes in JS and stays disabled', () => {
  const ctx=drawing()
  const batch=createLineBatch({trace(c){c.moveTo(8,9);throw Error('unavailable')}})
  const data=[1,2,3,4]
  batch.stroke(ctx,data);batch.stroke(ctx,data)
  assert.deepEqual(ctx.strokes,[data,data])
  assert.deepEqual(batch.getStats(),{fast:0,plain:2,failures:1,enabled:false})
})
