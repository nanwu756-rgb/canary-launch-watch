// SPDX-License-Identifier: GPL-3.0-only
import { after, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeRlp, encodeRlp, hexlify, ZeroAddress, ZeroHash } from 'ethers'
import sample from '../docs/real-launch.json' with { type: 'json' }
import evidence from '../docs/example/launch-proof.json' with { type: 'json' }
import { alteredLaunchProof, receiptKey, receiptLogs, verifyLaunchProof } from '../src/launch-proof.js'
import { encodeReceipt } from '../scripts/launch-proof.js'

const network = mock.method(globalThis, 'fetch', () => assert.fail('No network in offline verification'))
after(() => assert.equal(network.mock.callCount(), 0))

test('Launch proof | authenticates the published OpenFour launch under a fixed receipt root', async () => {
  const actual = await verifyLaunchProof()
  assert.deepEqual(actual, {
    height: 145080101, blockHash: sample.launch.blockHash,
    root: '0xf6f4241fd987699a3e116913f68ec73ea7e9745bc8c7ff362bc33bc26d4e05a6',
    core: sample.core, token: sample.token, presetId: '1795700948232', logIndex: 23,
  })
  assert.deepEqual(await verifyLaunchProof(structuredClone(evidence)), actual)
  assert.equal(evidence.transactionIndex, 2)
  assert.equal(evidence.receiptLogIndex, 19)
  assert.equal(evidence.proof.length, 3)
})

test('Launch proof | a single changed vault bit fails even though the receipt still decodes', async () => {
  const altered = alteredLaunchProof()
  const data = payload => receiptLogs(decodeRlp(payload.proof.at(-1))[1])[19][2]
  assert.equal(data(evidence), sample.launch.data)
  const changed = BigInt(data(altered)) ^ BigInt(data(evidence))
  assert(changed > 0n && (changed & (changed - 1n)) === 0n)
  await assert.rejects(verifyLaunchProof(altered))
  await verifyLaunchProof()
})

test('Launch proof | rejects mismatched checkpoint, index, surplus fields and malformed paths', async () => {
  const [root, branch, leaf] = evidence.proof
  for (const replacement of [
    { chainId: 56 }, { height: 145080118 }, { blockHash: ZeroHash }, { root: ZeroHash },
    { transactionIndex: 1 }, { logIndex: 19 }, { receiptLogIndex: 23 }, { extra: true },
    { proof: [] }, { proof: [root, branch] }, { proof: [root, branch, leaf, leaf] },
    { proof: [root, leaf, branch] }, { proof: [branch, root, leaf] },
    { proof: [root, root, leaf] }, { proof: [root, branch, '0xyy'] },
    { proof: [root, branch.slice(0, -2) + '00', leaf] },
  ]) await assert.rejects(verifyLaunchProof({ ...evidence, ...replacement }))
})

test('Launch proof | valid proof cannot authenticate a different local launch reference', async () => {
  for (const [object, field, value] of [
    [sample, 'core', ZeroAddress], [sample, 'token', ZeroAddress], [sample, 'presetId', '1'],
    [sample.balances.find(x => x.role === 'vault'), 'address', ZeroAddress],
    [sample.launch, 'data', '0x'], [sample, 'name', 'wrong'], [sample, 'totalSupply', '0'],
  ]) {
    const original = object[field]
    try {
      object[field] = value
      await assert.rejects(verifyLaunchProof())
    } finally { object[field] = original }
  }
})

test('Launch proof | RLP keys and synthetic typed envelopes retain the correct prefix', () => {
  assert.deepEqual([0, 1, 2, 127, 128, 256].map(i => hexlify(receiptKey(i))),
    ['0x80', '0x01', '0x02', '0x7f', '0x8180', '0x820100'])
  const bloom = '0x' + '00'.repeat(256)
  const stub = { status: '0x1', cumulativeGasUsed: '0xabc', logsBloom: bloom, logs: [] }
  const body = encodeRlp(['0x01', '0x0abc', bloom, []])
  for (const type of [0, 1, 2, 3, 4]) {
    const bytes = encodeReceipt({ ...stub, type })
    assert.equal(hexlify(bytes), type ? '0x0' + type + body.slice(2) : body)
    assert.deepEqual(receiptLogs(bytes), [])
  }
  const failed = encodeReceipt({ ...stub, status: '0x0' })
  assert.equal(decodeRlp(failed)[0], '0x')
  assert.throws(() => receiptLogs(failed), /successful/)
  assert.throws(() => receiptLogs('0x00' + body.slice(2)), /Unsupported/)
  assert.throws(() => receiptLogs('0x7f' + body.slice(2)), /Unsupported/)
})
