import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHAIN, preflight } from '../src/room-policy.js'
import { store } from '../server/store.js'
test('Snapshot safety | refuse historical wallet rooms even if an operator enables the adapter', t=>{
  const db=store(':memory:',{allowEOA:true})
  t.after(()=>db.close())
  for(const n of [3,4,5,6,7,8]){
    const result=preflight(n)
    assert.deepEqual(result,{available:1,minimum:Math.max(n,5),reconciled:true,ready:false})
    assert.throws(()=>db.create(n,CHAIN),/Insufficient holder pool/)
  }
})
