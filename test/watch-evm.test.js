// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { createEVM } from '@ethereumjs/evm'
import { createCustomCommon, Mainnet } from '@ethereumjs/common'
import { createAddressFromString } from '@ethereumjs/util'
import { AbiCoder, Interface, ZeroAddress, ZeroHash, getBytes, hexlify, id, keccak256, toBeHex } from 'ethers'
import batch from '../docs/example/watch-batch.json' with { type: 'json' }
import board from '../docs/example/watch-board.json' with { type: 'json' }
import receipt from '../docs/example/watch-receipt.json' with { type: 'json' }
import { buildWatch, executeWatch, initData } from '../scripts/watch-evm.js'
import { makeEvmVerifier } from '../scripts/evm.js'
import { auditRoom, launch, reference } from '../src/room-policy.js'
import { LOCAL_WATCH, registration } from '../src/watch.js'

test('WATCH | constructor allocates the five recorded seats and reproduces the audited board', async () => {
  const { meta, read } = await executeWatch(batch)
  const { iface } = buildWatch()
  const value = async (name, ...args) => iface.decodeFunctionResult(name, await read(name, args))[0]
  assert.deepEqual(meta, board.meta)
  assert.equal(meta.mode, LOCAL_WATCH)
  assert.equal(meta.ledger.creationHash, keccak256(initData(batch)))
  assert.equal(await value('round'), batch.round)
  assert.equal(await value('symbol'), 'WATCH')
  assert.equal(await value('decimals'), 0n)
  assert.equal(await value('referenceToken'), launch.token)
  assert.equal(await value('preset'), BigInt(launch.presetId))
  assert.equal(await value('totalSupply'), 5n)
  assert.equal(new Set(meta.ledger.holders).size, 5)
  for (const [i, holder] of meta.ledger.holders.entries()) {
    assert.equal(await value('seats', i), holder)
    assert.equal(await value('balanceOf', holder), 1n)
  }
  assert.equal(await value('balanceOf', ZeroAddress), 0n)
  const audit = await auditRoom(board, receipt, await makeEvmVerifier())
  assert.deepEqual(audit.anchor, receipt)
  assert.equal(audit.verified, 3)
  assert.deepEqual(audit.review, [board.records[0].host])
})

// executeWatch passes the batch straight to Solidity. A JS validation error
// must not accidentally satisfy a test of the constructor's custom errors.
test('WATCH | altered controller, nullifier, proof or enrollment round fails in the local EVM constructor', async () => {
  const [first, second] = batch.entries
  for (const mutation of [
    { member: String(BigInt(first.member) + 1n) },
    { nullifier: second.nullifier },
    { points: second.points },
  ]) {
    const bad = structuredClone(batch)
    Object.assign(bad.entries[0], mutation)
    await assert.rejects(executeWatch(bad), /WATCH constructor rejected: BadProof/)
  }
  await assert.rejects(executeWatch({ ...batch, round: id('another WATCH round') }), /constructor rejected: BadProof/)
})

test('WATCH | rejects empty round, undersized and oversized batches, duplicates and out-of-order seats', async () => {
  const entries = batch.entries
  const malformed = [
    { ...batch, round: ZeroHash },
    { ...batch, entries: entries.slice(0, 4) },
    { ...batch, entries: [...entries, ...entries.slice(0, 4)] },
    { ...batch, entries: [entries[0], entries[0], ...entries.slice(2)] },
    { ...batch, entries: [entries[1], entries[0], ...entries.slice(2)] },
  ]
  for (const bad of malformed) await assert.rejects(executeWatch(bad), /constructor rejected: BadRoster/)
})

test('WATCH | rejects a different chain and an unrelated OpenFour preset', async () => {
  await assert.rejects(executeWatch(batch, { chainId: 56 }), /constructor rejected: BadNetwork/)
  await assert.rejects(executeWatch(batch, { preset: 1778027615722n }), /constructor rejected: BadLaunch/)
})

// The production rehearsal only exposes static reads. Keep a separate local VM
// here to test seat calls and exact revert data under ordinary, writable CALLs.
async function deployment({ core = launch.core, token = launch.token } = {}) {
  const common = createCustomCommon({ chainId: 97 }, Mainnet, { hardfork: 'cancun' })
  const vm = await createEVM({ common })
  async function fixture(address, types, values) {
    const payload = AbiCoder.defaultAbiCoder().encode(types, values)
    const size = toBeHex(getBytes(payload).length, 1).slice(2)
    // Copy a constant ABI response from the 12-byte prefix's end and return it.
    const runtime = '0x60' + size + '600c60003960' + size + '6000f3' + payload.slice(2)
    await vm.stateManager.putCode(createAddressFromString(address), getBytes(runtime))
  }
  await fixture(reference.registry, ['address'], [core])
  await fixture(launch.core, ['uint32', 'address', 'uint256', 'address'], [1, ZeroAddress, launch.presetId, token])
  const { iface } = buildWatch()
  const { createdAddress, execResult } = await vm.runCall({ data: getBytes(initData(batch)), gasLimit: 16_000_000n })
  if (execResult.exceptionError) throw Error(iface.parseError(execResult.returnValue).name)
  assert.equal(createdAddress.toString(), board.meta.ledger.token.toLowerCase())
  return async (address, abi, name, args = []) => {
    const { execResult: result } = await vm.runCall({
      caller: createAddressFromString(board.meta.ledger.holders[0]),
      to: createAddressFromString(address), data: getBytes(abi.encodeFunctionData(name, args)),
    })
    if (result.exceptionError) throw Error(abi.parseError(hexlify(result.returnValue)).name)
    return abi.decodeFunctionResult(name, result.returnValue)[0]
  }
}

test('WATCH | refuses a changed registry target or a mismatched Core token', async () => {
  await assert.rejects(deployment({ core: ZeroAddress }), /BadLaunch/)
  await assert.rejects(deployment({ token: ZeroAddress }), /BadLaunch/)
})

test('WATCH | seat verifies its own controller, rejects substituted proof inputs and locks all transfers', async () => {
  const call = await deployment()
  const seat = new Interface([
    'function controller() view returns(uint256)',
    'function verifier() view returns(address)',
    'function controls(uint256,uint256,uint256,uint256[8]) view returns(bool)',
  ])
  const { token, holders: [a, b], verifier } = board.meta.ledger
  const first = batch.entries[0]
  const { scope, message } = registration(batch.round, first.member)
  const inputs = [message, scope, first.nullifier, first.points]
  assert.equal(await call(a, seat, 'controller'), BigInt(first.member))
  assert.equal(await call(a, seat, 'verifier'), verifier)
  assert.equal(await call(a, seat, 'controls', inputs), true)
  assert.equal(await call(b, seat, 'controls', inputs), false)
  assert.equal(await call(a, seat, 'controls', [0, ...inputs.slice(1)]), false)
  const { iface } = buildWatch()
  for (const [method, args] of [['approve', [b, 1]], ['transfer', [b, 1]], ['transferFrom', [a, b, 1]]]) {
    await assert.rejects(call(token, iface, method, args), { message: 'Locked' })
  }
  assert.equal(await call(token, iface, 'allowance', [a, b]), 0n)
  assert.equal(await call(token, iface, 'balanceOf', [a]), 1n)
  assert.equal(await call(token, iface, 'balanceOf', [b]), 1n)
  assert.equal(await call(token, iface, 'totalSupply'), 5n)
})
