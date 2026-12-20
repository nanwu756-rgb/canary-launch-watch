// SPDX-License-Identifier: GPL-3.0-only
import {contextFor,verifyLaunchSignal} from './launch-signal.js'
import {verifyLaunchProof,alteredLaunchProof} from './launch-proof.js'
import {chain} from './bsc-example.js'

// Only count the intended rejection. A missing chunk or a verifier failure
// should never produce the green "Rejected" state in the walkthrough.
const reasons={
  tamper:'Missing node in DB',
  swap:'Wrong OpenFour launch',
  repeat:'Repeated or unordered quorum nullifier'
}
export async function expectedRejection(kind,verify) {
  if(!Object.hasOwn(reasons,kind))throw Error('Unknown drill')
  try{await verify()}catch(error){
    if(error instanceof Error && error.message===reasons[kind])return
    throw error
  }
  throw Error('Unexpected acceptance')
}
export async function diagnose(kind,active) {
  if(kind==='tamper'){
    await verifyLaunchProof()
    const edited=alteredLaunchProof()
    return expectedRejection(kind,()=>verifyLaunchProof(edited))
  }
  const page=contextFor(active.pin), card=structuredClone(active.card)
  if(kind==='repeat')card.proofs[2]=card.proofs[1]
  if(kind==='swap')page.token=chain.contract
  await expectedRejection(kind,()=>verifyLaunchSignal(page,card))
}
