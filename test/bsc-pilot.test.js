// SPDX-License-Identifier: GPL-3.0-only
// Verify the exported reports and their binding to the saved BSC checkpoint.
// These tests neither fetch chain state nor attest that a deployment occurred.
import {after, mock, test} from 'node:test'
import assert from 'node:assert/strict'
import {id} from 'ethers'
import pilot from '../docs/example/bsc-pilot.json' with {type:'json'}
import receipt from '../docs/example/bsc-receipt.json' with {type:'json'}
import rehearsalBatch from '../docs/example/watch-batch.json' with {type:'json'}
import rehearsalBoard from '../docs/example/watch-board.json' with {type:'json'}
import rehearsalReceipt from '../docs/example/watch-receipt.json' with {type:'json'}
import {makeEvmVerifier} from '../scripts/evm.js'
import {localWatch} from '../scripts/watch-evm.js'
import {auditWatch, addReports, bundleFor} from '../src/watch-bundle.js'
import {LIVE_WATCH, LOCAL_WATCH} from '../src/watch.js'
import {auditRoom, head, roomPolicy} from '../src/room-policy.js'
import {binding} from '../src/policy.js'

const offline=mock.method(globalThis,'fetch',()=>assert.fail('Offline fixture only'))
after(async()=>{
  await globalThis.curve_bn128?.terminate()
  assert.equal(offline.mock.callCount(),0)
})

const {batch,board}=pilot
const {meta,records}=board
const domain='claim-moonfin.example'
const rehearsal={batch:rehearsalBatch,board:rehearsalBoard}

// Recompute public log metadata so that negative tests reach the underlying
// proof, roster or independent receipt check rather than a stale log head.
function rewritten(bundle,rows){
  const copy=structuredClone(bundle)
  copy.board.records=structuredClone(rows)
  copy.board.head=head(copy.board.pin,copy.board.records)
  return copy
}

async function rejectMigration(target,rows,reason){
  const outcome=await addReports(target,undefined,rows)
  assert.equal(outcome.accepted,0)
  assert.equal(outcome.duplicates,0)
  assert.equal(outcome.invalid,rows.length)
  assert.deepEqual(outcome.next,target)
  assert.deepEqual(outcome.result.review,[])
  await assert.rejects(auditWatch(rewritten(target,rows)),reason)
}

test('BSC pilot | SDK and local Solidity verify the same three reports and final receipt',async()=>{
  assert.equal(meta.mode,LIVE_WATCH)
  assert.equal(meta.asset.chainId,97)
  assert.equal(meta.ledger.token,'0x407d1b672CFC7ca559E23E67608EeF779e59045d')
  assert.equal(meta.ledger.tx,'0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4')
  assert.equal(meta.ledger.height,149367427)
  assert.equal(batch.entries.length,5)
  assert.equal(new Set(records.map(r=>r.proof.nullifier)).size,3)
  const result=await auditWatch(pilot,receipt)
  assert.deepEqual(result.anchor,receipt)
  assert.equal(result.verified,3)
  assert.deepEqual(result.counts,{[domain]:3,'fin-rewards.example':0,'moonfin-drop.example':0})
  assert.deepEqual(result.review,[domain])
  assert.deepEqual(await auditRoom(board,receipt,await makeEvmVerifier()),result)
})

test('BSC pilot | replay from the empty allocation reaches review only with the third distinct report',async()=>{
  const empty=bundleFor(batch,meta)
  const first=await addReports(empty,undefined,records.slice(0,2))
  assert.equal(first.accepted,2)
  assert.deepEqual(first.result.review,[])
  const next=await addReports(first.next,first.result.anchor,[records[0],records[2],records[2]])
  assert.equal(next.duplicates,2)
  assert.equal(next.invalid,0)
  assert.equal(next.accepted,1)
  assert.deepEqual(next.result.anchor,receipt)
  assert.deepEqual(next.result.review,[domain])
  assert.deepEqual(next.next,pilot)
  assert.equal(first.next.board.records.length,2)
})

test('BSC pilot | changing to another allowed domain fails even with a fresh log head',async()=>{
  const changed={...records[0],host:'fin-rewards.example'}
  await rejectMigration(bundleFor(batch,meta),[changed],/Wrong domain or statement/)
  const outcome=await addReports(pilot,receipt,[changed,records[0]])
  assert.equal(outcome.invalid,1)
  assert.equal(outcome.duplicates,1)
  assert.deepEqual(outcome.next,pilot)
})

test('BSC pilot | an archived duplicate fails even when substituted for a different report',async()=>{
  const duplicate=rewritten(pilot,[records[0],records[1],records[0]])
  await assert.rejects(auditWatch(duplicate),/Duplicate nullifier/)
})

test('BSC pilot | the retained receipt detects deletion and reordering after recomputing the head',async()=>{
  const shorter=rewritten(pilot,records.slice(1))
  const unanchored=await auditWatch(shorter)
  assert.equal(unanchored.verified,2)
  assert.deepEqual(unanchored.review,[])
  await assert.rejects(auditWatch(shorter,receipt),/History conflict/)
  await assert.rejects(auditWatch(rewritten(pilot,[...records].reverse()),receipt),/History conflict/)
})

test('BSC pilot | the original rehearsal and BSC pilot reject each other’s reports and receipts',async()=>{
  assert.equal((await auditWatch(rehearsal,rehearsalReceipt)).verified,3)
  await rejectMigration(bundleFor(batch,meta),rehearsalBoard.records,/Wrong membership root/)
  await rejectMigration(bundleFor(rehearsalBatch,rehearsalBoard.meta),records,/Wrong membership root/)
  await assert.rejects(auditWatch(pilot,rehearsalReceipt),/History conflict/)
  await assert.rejects(auditWatch(rehearsal,receipt),/History conflict/)
})

test('BSC pilot | even the same enrollment batch loses its BSC report scope in a local EVM rehearsal',async()=>{
  const local=await localWatch(batch)
  assert.equal(local.mode,LOCAL_WATCH)
  assert.equal(local.ledger.creationHash,meta.ledger.creationHash)
  assert.equal(roomPolicy(local).root,roomPolicy(meta).root)
  assert.notEqual(roomPolicy(local).pin,roomPolicy(meta).pin)
  await rejectMigration(bundleFor(batch,local),records,/Wrong domain or statement/)
})

test('BSC pilot | relabeling the same rehearsal roster with a BSC checkpoint cannot migrate proofs',async()=>{
  // A synthetic checkpoint isolates the mode and checkpoint from roster changes.
  const projected=structuredClone(rehearsalBoard.meta)
  projected.mode=LIVE_WATCH
  Object.assign(projected.ledger,{tx:id('fixture tx'),blockHash:id('fixture block'),height:1})
  assert.equal(roomPolicy(projected).root,roomPolicy(rehearsalBoard.meta).root)
  await rejectMigration(bundleFor(rehearsalBatch,projected),rehearsalBoard.records,/Wrong domain or statement/)
})

test('BSC pilot | substituting the transaction or the contract allocation changes the report scope',async()=>{
  const {token,verifier,holders}=rehearsalBoard.meta.ledger
  for(const change of [{tx:id('different transaction')},{token,verifier,holders}]){
    const other=structuredClone(meta)
    Object.assign(other.ledger,change)
    const target=bundleFor(batch,other)
    assert.notEqual(target.board.pin,board.pin)
    assert.equal(roomPolicy(other).root,roomPolicy(meta).root)
    await rejectMigration(target,records,/Wrong domain or statement/)
  }
})

test('BSC pilot | rewriting the public scope for another checkpoint does not repair the proof',async()=>{
  const other=structuredClone(meta)
  other.ledger.blockHash=id('different block')
  const changed=structuredClone(records[0])
  Object.assign(changed.proof,binding(roomPolicy(other),changed.host))
  await rejectMigration(bundleFor(batch,other),[changed],/Invalid zero-knowledge proof/)
})

test('BSC pilot | replacing a member or pairing the log with another valid batch is rejected',async()=>{
  const changed=structuredClone(meta)
  changed.members[0]='1'
  const wrongRoster=rewritten(bundleFor(batch,changed),records)
  await assert.rejects(auditWatch(wrongRoster),/Wrong WATCH batch/)
  await assert.rejects(auditWatch({batch:rehearsalBatch,board},receipt),/Wrong WATCH batch/)
  const forged=structuredClone(wrongRoster)
  forged.batch.entries[0].member='1'
  await assert.rejects(auditWatch(forged),/Bad enrollment proof/)
})
