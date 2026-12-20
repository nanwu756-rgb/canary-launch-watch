// SPDX-License-Identifier: GPL-3.0-only
import { pilot,checkpoint,chain,checkBsc,replay } from '../src/bsc-example.js'
import { auditRoom } from '../src/room-policy.js'
import { auditWatch } from '../src/watch-bundle.js'
import { makeEvmVerifier } from './evm.js'
import { buildWatch,initData } from './watch-evm.js'
import { keccak256 } from 'ethers'
import assert from 'node:assert/strict'
import {layout} from '../src/bsc-storage.js'
try{
  const {board:{meta}}=pilot
  const result=await auditWatch(pilot,checkpoint)
  const evidence=await checkBsc(meta)
  const build=buildWatch()
  assert.equal(keccak256(initData(pilot.batch)),meta.ledger.creationHash)
  assert.deepEqual(layout(meta).map(a=>a.hash),
    [build.token,...meta.members.map(()=>build.seat),build.verifier].map(x=>keccak256(x)))
  const counts=await replay()
  assert.deepEqual(await auditRoom(pilot.board,checkpoint,await makeEvmVerifier()),result)
  console.log(JSON.stringify({
    scope:'Offline check against a pinned BSC testnet state root. One operator. Fictional reports.',
    deployment:chain.blockNumber,token:chain.contract,tx:chain.tx,
    storage:evidence,enrollments:meta.members.length,balances:meta.ledger.balances,
    verifiedBy:['Semaphore SDK','Solidity in memory'],fromZero:counts,
    review:result.review,receipt:result.anchor
  },null,2))
}finally{await globalThis.curve_bn128?.terminate()}
