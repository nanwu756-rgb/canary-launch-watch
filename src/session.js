import { isAddress, ZeroAddress } from 'ethers'
import { Identity, generateProof } from '@semaphore-protocol/core'
import { DEPTH, HOSTS, SIZE, policy, binding, requireThat } from './policy.js'
import { check, exportBoard } from './audit.js'

// Synthetic issuer. In deployment this would need an authenticated, fixed-block snapshot.
// The claims below are never read from a wallet or a network.
export function issue(rows) {
  const seen = new Set()
  const commitments = []
  for (const { address, balance, commitment } of rows) {
    requireThat(isAddress(address) && address.toLowerCase() !== ZeroAddress, 'Invalid enrollment address')
    requireThat(typeof balance === 'bigint' && balance >= 0n, 'Invalid balance')
    if (balance === 0n) continue
    requireThat(!seen.has(address.toLowerCase()), 'Duplicate enrollment')
    seen.add(address.toLowerCase())
    commitments.push(String(commitment))
  }
  return policy(commitments.sort())
}

export function session(artifacts) {
  const ids = Array.from({ length: SIZE + 1 }, () => new Identity())
  const p = issue(ids.map((id, n) => ({
    address: '0x' + (n+1).toString(16).padStart(40, '0'),
    balance: n === SIZE ? 0n : BigInt(1+n),
    commitment: id.commitment
  })))
  const records = []
  const used = new Set()
  async function prove(index, host) {
    const id = ids[index]
    requireThat(id && p.group.indexOf(id.commitment) >= 0, 'Not in the holder snapshot')
    const { message, scope } = binding(p, host)
    const proof = await generateProof(id, p.group, BigInt(message), BigInt(scope), DEPTH, artifacts)
    return { host, proof }
  }
  async function submit(index, host) {
    const record = await prove(index, host)
    await check(p, record, used)
    records.push(record)
    return structuredClone(record)
  }
  async function seed() {
    await submit(7, HOSTS[0])
    await submit(17, HOSTS[0])
    await submit(25, HOSTS[1])
  }
  return { p, prove, submit, seed, board: () => exportBoard(p, records) }
}
