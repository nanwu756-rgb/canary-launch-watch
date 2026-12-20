// SPDX-License-Identifier: GPL-3.0-only
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import receipt from '../docs/example/field-bench.json' with { type: 'json' }
import { fieldReview, checkFieldAnchor, reviewItems, currentCase, decide, warning } from '../src/moderation.js'
let board, result
before(async()=>{ ({board,result}=await fieldReview(receipt)) })
after(()=>globalThis.curve_bn128?.terminate())

test('Field review | authenticated one-machine result only, no ROOM metadata or individual proofs',()=>{
  assert.equal(result.field.mode,'bench')
  assert.deepEqual(reviewItems(board,result),[{host:result.field.domain,count:3,ready:true}])
  assert.equal(result.field.passes,2)
  assert.equal(result.field.newCredentials,5)
  assert.equal(result.field.confirmations,5)
  assert(!board.meta && !board.records)
  assert.throws(()=>reviewItems(board,structuredClone(result)),/Unverified/)
  assert.throws(()=>reviewItems({...board},result),/Unverified/)
  assert.doesNotMatch(JSON.stringify({board,result}),/nullifier|points|merkleTreeRoot|grants|badge/)
})

test('Field review | pin and head must match, and both manual checks are required',()=>{
  const host=result.field.domain, checked={team:true,channels:true}
  const saved=decide(board,result,host,'caution',checked)
  assert.deepEqual(currentCase(board,result,host,saved),saved)
  assert.equal(saved.anchor.format,'canary/field-anchor/1')
  assert.doesNotMatch(warning(saved,'en'),/https?:|0x|[0-9]|nullifier/)
  assert.doesNotThrow(()=>checkFieldAnchor(board,saved.anchor))
  for(const field of ['pin','head']){
    const anchor={...saved.anchor,[field]:'0x'+'00'.repeat(32)}
    assert.throws(()=>checkFieldAnchor(board,anchor),/Conflicting/)
    assert.equal(currentCase(board,result,host,{...saved,anchor}),null)
  }
  for(const field of ['team','channels']){
    assert.throws(()=>decide(board,result,host,'caution',{...checked,[field]:false}),/Finish/)
  }
  assert.throws(()=>decide(board,result,'unknown.example','caution',checked),/No reviewable/)
  assert.equal(currentCase(board,result,host,{...saved,count:4}),null)
})

test('Field review | rejects a substituted mode or missing confirmation before any review',async()=>{
  const bad=structuredClone(receipt)
  bad.log.roster.offer.mode='witness'
  await assert.rejects(fieldReview(bad))
  await assert.rejects(fieldReview({...receipt,acks:receipt.acks.slice(1)}))
})
