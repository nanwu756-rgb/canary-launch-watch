// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import sample from '../docs/state-proof.json' with { type: 'json' }
import { sampleRoot, verifyBalance } from '../scripts/probe-balance.js'

// The root is pinned in the verifier, independently of the untrusted sample.
const check = changes => verifyBalance({ ...sample, ...changes }, sampleRoot)

test('Balance | TSLAM41395 pool inclusion and vault absence at BSC testnet block 149353790', async () => {
  assert.equal(sample.blockNumber, 149353790)
  assert.equal(sample.decimals, 18)
  assert.deepEqual(await check({}), {
    poolBalance: '200000000000000000000000',
    vaultBalance: '0',
  })
})

test('Balance | rejects a changed checkpoint or a substituted state root', async () => {
  await assert.rejects(check({ blockNumber: sample.blockNumber + 1 }), /Wrong sample block metadata/)
  await assert.rejects(check({ stateRoot: sample.blockHash }), /Unexpected proof context/)
})

test('Balance | rejects a false nonzero vault balance', async () => {
  await assert.rejects(check({ vaultBalance: '1' }), /Proven balance mismatch/)
})

test('Balance | rejects a false zero pool balance', async () => {
  await assert.rejects(check({ poolBalance: '0' }), /Proven balance mismatch/)
})

test('Balance | rejects a truncated token account proof', async () => {
  await assert.rejects(check({ accountProof: sample.accountProof.slice(1) }), /Invalid proof/)
})

test('Balance | rejects a pool storage proof supplied for the vault', async () => {
  await assert.rejects(check({ vaultProof: sample.poolProof }), /Invalid proof/)
})

test('Balance | a missing pool proof cannot establish an empty slot', async () => {
  await assert.rejects(check({ poolProof: [], poolBalance: '0' }), /Malformed state proof/)
})
