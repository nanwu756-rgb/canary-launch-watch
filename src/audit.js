import { verifyProof } from '@semaphore-protocol/core/proof'
import { FORMAT, HOSTS, DEPTH, SIZE, THRESHOLD, digest, requireThat, validField, exactFields, binding, policy } from './policy.js'

const BASE = 21888242871839275222246405745257275088696311157297823662689037894645226208583n
// Parsing and policy checks run before any comparatively expensive proof verification.
export async function check(p, record, used, verify = verifyProof) {
  exactFields(record, ['host', 'proof'])
  const { host, proof } = record
  const expected = binding(p, host)
  exactFields(proof, ['merkleTreeDepth','merkleTreeRoot','nullifier','message','scope','points'])
  requireThat(proof.merkleTreeDepth === DEPTH && proof.merkleTreeRoot === p.root, 'Wrong membership root or depth')
  requireThat(proof.scope === expected.scope && proof.message === expected.message, 'Wrong domain or statement')
  requireThat(validField(proof.nullifier), 'Malformed nullifier')
  requireThat(Array.isArray(proof.points) && proof.points.length === 8 && proof.points.every(
    s => typeof s === 'string' && /^(0|[1-9]\d{0,76})$/.test(s) && BigInt(s) < BASE), 'Malformed proof')
  requireThat(!used.has(proof.nullifier), 'Duplicate nullifier')
  let valid = false
  try { valid = await verify(proof) } catch { /* Untrusted input fails closed. */ }
  requireThat(valid === true, 'Invalid zero-knowledge proof')
  // A second check keeps concurrent submissions from racing across the await.
  requireThat(!used.has(proof.nullifier), 'Duplicate nullifier')
  used.add(proof.nullifier)
}

export function exportBoard(p, records) {
  return structuredClone({ format: FORMAT, event: p.event, members: p.members, records })
}

export async function audit(data, expectedPin, verify = verifyProof) {
  exactFields(data, ['format','event','members','records'])
  requireThat(data.format === FORMAT, 'Unsupported format')
  const p = policy(data.members, data.event)
  requireThat(expectedPin === p.pin, 'Roster pin mismatch')
  requireThat(Array.isArray(data.records) && data.records.length <= SIZE * HOSTS.length, 'Invalid record count')
  const used = new Set()
  const counts = Object.fromEntries(HOSTS.map(x => [x, 0]))
  for (const r of data.records) {
    await check(p, r, used, verify)
    counts[r.host]++
  }
  return { pin: p.pin, digest: digest(data), verified: used.size, counts,
    review: HOSTS.filter(h => counts[h] >= THRESHOLD) }
}
