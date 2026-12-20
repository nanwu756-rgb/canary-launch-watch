// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { verifyProof } from '@semaphore-protocol/core'
import { makeEvmVerifier } from '../scripts/evm.js'
import { session } from '../src/session.js'
import { loadArtifacts } from '../src/artifacts.js'
import { audit } from '../src/audit.js'
import { HOSTS } from '../src/policy.js'

test('Solidity and SDK agree on a local depth-5 proof and modified public signals', async (t) => {
  // Release the SDK's ffjavascript worker pool in this isolated test process.
  t.after(() => globalThis.curve_bn128?.terminate())
  const verify = await makeEvmVerifier()
  const artifacts = await loadArtifacts(name => readFile(new URL('../public/' + name, import.meta.url)))
  const demo = session(artifacts)
  const { proof } = await demo.submit(16, HOSTS[0])
  assert.equal(await verifyProof(proof), true)
  assert.equal(await verify(proof), true)
  for (const field of ['message', 'scope', 'merkleTreeRoot', 'nullifier']) {
    const changed = { ...proof, [field]: String(BigInt(proof[field]) + 1n) }
    assert.equal(await verifyProof(changed), false, 'SDK rejected modified ' + field)
    assert.equal(await verify(changed), false, 'EVM rejected modified ' + field)
  }
  assert.equal(await verify({ ...proof, merkleTreeDepth: 4 }), false)
  assert.equal(await verify({ ...proof, points: proof.points.slice(1) }), false)
  assert.equal(await verify({ ...proof, scope: String(1n << 256n) }), false)
  assert.equal(await verify({ ...proof, message: null }), false)
  assert.equal(await verify(null), false)

  // The stateless verifier accepts the same proof again. The board must reject a replay.
  const board = demo.board()
  assert.equal((await audit(board, demo.p.pin, verify)).verified, 1)
  board.records.push(structuredClone(board.records[0]))
  await assert.rejects(audit(board, demo.p.pin, verify), /Duplicate nullifier/)
})
