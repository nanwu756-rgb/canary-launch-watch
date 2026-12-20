// SPDX-License-Identifier: GPL-3.0-only
// Public test data only. No live provider or participant information.
import pilot from '../docs/example/bsc-pilot.json' with { type: 'json' }
import checkpoint from '../docs/example/bsc-receipt.json' with { type: 'json' }
import chain from '../docs/bsc-receipt.json' with { type: 'json' }
import { requireThat,HOSTS } from './policy.js'
import { bundleFor,addReports,auditWatch } from './watch-bundle.js'
export { pilot, checkpoint, chain }
export const anchor=Object.freeze({
  chainId:97, height:149367796,
  blockHash:'0xd072348f55c065703988aa3f05580a750c3c6d514921fe952c118a1fb71831cc',
  stateRoot:'0xe8f920af30e4c7f04c45bad8729b09bd3bfaf48bc3cc2053e895f058335f2cac',
  pin:'0x51cbb73d9a8404e8001e1f58f740eef55bdba172133f2cf2faba1bec8876a98a'
})

export async function checkBsc(meta){
  const {verifyStorage}=await import('./bsc-storage.js')
  const {default:evidence}=await import('../docs/example/bsc-storage.json',{with:{type:'json'}})
  const data=await verifyStorage(meta,evidence,anchor)
  const {ledger}=meta
  requireThat(chain.chainId===97&&chain.status==='success'&&chain.tx===ledger.tx&&chain.contract===ledger.token&&
    chain.blockHash===ledger.blockHash&&chain.blockNumber===ledger.height&&chain.mints.length===data.seats&&
    chain.mints.every((x,i)=>x.seat===ledger.holders[i]&&x.units===1),'Inconsistent receipt summary')
  return data
}

// Replay the positive and negative cases with the saved proofs, without secrets.
export async function replay(){
  const {batch,board}=pilot
  const start=bundleFor(batch,board.meta)
  const {anchor:zero}=await auditWatch(start)
  const entries=board.records
  const attempt=await addReports(start,zero,[...entries,entries[0],{...entries[1],host:HOSTS[1]}])
  const {accepted,duplicates,invalid,result}=attempt
  requireThat(accepted===3&&duplicates===1&&invalid===1&&result.review[0]===HOSTS[0]&&
    result.anchor.head===checkpoint.head&&checkpoint.size===3&&checkpoint.pin===anchor.pin,
    'Unexpected report exercise')
  return {accepted,duplicates,invalid}
}
