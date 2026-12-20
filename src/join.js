import { verifyProof } from '@semaphore-protocol/core/proof'
import { DEPTH, digest, requireThat, validField, exactFields } from './policy.js'

// A singleton proof shows possession at enrollment. No anonymity at this step.
export function joinInputs(roomId, seat, member) {
  return {
    message: BigInt(digest(['canary/enroll/v2',roomId,seat,member])),
    scope: BigInt(digest(['canary/join/v2',roomId,seat]))
  }
}
export async function checkJoin(roomId, seat, member, proof) {
  requireThat(validField(member),'Invalid commitment')
  const {message,scope}=joinInputs(roomId,seat,member)
  exactFields(proof,['merkleTreeDepth','merkleTreeRoot','nullifier','message','scope','points'])
  requireThat(proof.scope===String(scope) && proof.message===String(message) &&
    proof.merkleTreeDepth===DEPTH && proof.merkleTreeRoot===member &&
    validField(proof.nullifier) && Array.isArray(proof.points) && proof.points.length===8 &&
    proof.points.every(x=>typeof x==='string' && /^[0-9]{1,77}$/.test(x)) &&
    await verifyProof(proof),'Invalid possession proof')
}
