// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEVM } from '@ethereumjs/evm'
import { createCustomCommon, Mainnet } from '@ethereumjs/common'
import { createAddressFromString } from '@ethereumjs/util'
import { Interface, ZeroAddress, concat, dataSlice, getAddress, getBytes, hexlify, id, keccak256 } from 'ethers'
import { compilePilot, pilotData, rehearsePilot } from '../scripts/pilot-token.js'

const labels = Array.from({ length: 9 }, (_, i) => getAddress(dataSlice(id('offline pilot test ' + i), 12)))
const five = labels.slice(0, 5)
const artifact = compilePilot()
const abi = new Interface(artifact.abi)
const runtimeHash = '0xe039476bb04a8b951630889afe7b3d013b4384f6870d741e1827b78777bd34a9'

// Bypass the JS input validation here to independently exercise the Solidity guards.
async function construct(participants, chainId = 97, withCode) {
  const common = createCustomCommon({ chainId }, Mainnet, { hardfork: 'cancun' })
  const vm = await createEVM({ common })
  if (withCode) await vm.stateManager.putCode(createAddressFromString(withCode), getBytes('0x6000'))
  const data = getBytes(concat([artifact.bytecode, abi.encodeDeploy([participants])]))
  const { execResult, createdAddress: to } = await vm.runCall({ data, gasLimit: 3_000_000n })
  if (execResult.exceptionError) throw Error(abi.parseError(execResult.returnValue).name)
  assert.equal(hexlify(await vm.stateManager.getCode(to)), artifact.runtime)
  const caller = createAddressFromString(participants[0])
  return async (method, ...args) => {
    const input = getBytes(abi.encodeFunctionData(method, args))
    const { execResult } = await vm.runCall({ to, caller, data: input })
    if (execResult.exceptionError) throw Error(abi.parseError(execResult.returnValue).name)
    return abi.decodeFunctionResult(method, execResult.returnValue)[0]
  }
}

test('PILOT | fixed runtime, encoded creation data and independent rehearsal', async () => {
  assert.equal(keccak256(artifact.runtime), runtimeHash)
  assert.equal(pilotData(five), concat([artifact.bytecode, abi.encodeDeploy([five])]))
  const local = await rehearsePilot()
  assert.equal(local.runtimeHash, runtimeHash)
  assert.equal(local.totalSupply, 5)
  assert.deepEqual(local.balances, [1, 1, 1, 1, 1])
})

test('PILOT | every supported roster size has one unit per address and identical runtime', async () => {
  for (const size of [5, 6, 7, 8]) {
    const roster = labels.slice(0, size)
    const call = await construct(roster)
    assert.equal(await call('name'), 'Canary Pilot - No Value')
    assert.equal(await call('symbol'), 'PILOT')
    assert.equal(await call('decimals'), 0n)
    assert.equal(await call('referenceToken'), '0x54cFa364f251c062cd018216Ba26fa99b5868bEE')
    assert.equal(await call('totalSupply'), BigInt(size))
    for (const label of roster) assert.equal(await call('balanceOf', label), 1n)
    assert.equal(await call('balanceOf', labels[8]), 0n)
  }
})

test('PILOT | JS and Solidity reject wrong size, zero address and duplicate allocations', async () => {
  for (const bad of [[], five.slice(0, 4), labels]) {
    assert.throws(() => pilotData(bad), /Expected 5/)
    await assert.rejects(construct(bad), /InvalidSize/)
  }
  const zero = [...five, ZeroAddress]
  const repeated = [...five, five[1].toLowerCase()]
  assert.throws(() => pilotData(zero), /Invalid participant/)
  assert.throws(() => pilotData(repeated), /Duplicate participant/)
  assert.throws(() => pilotData([...five, 'not an address']), /Invalid participant/)
  await assert.rejects(construct(zero), /InvalidParticipant/)
  await assert.rejects(construct(repeated), /DuplicateParticipant/)
})

test('PILOT | chain 97 only, existing bytecode disqualifies a participant', async () => {
  await assert.rejects(construct(five, 56), /WrongChain/)
  await assert.rejects(construct(five, 97, five[2]), /InvalidParticipant/)
})

test('PILOT | no issuer functions, approvals or transfers after allocation', async () => {
  const call = await construct(five)
  const [a, b] = five
  const methods = abi.fragments.filter(f => f.type === 'function').map(f => f.name).sort()
  assert.deepEqual(methods, ['allowance', 'approve', 'balanceOf', 'decimals', 'name',
    'referenceToken', 'symbol', 'totalSupply', 'transfer', 'transferFrom'])
  await assert.rejects(call('transfer', b, 1n), /NonTransferable/)
  await assert.rejects(call('approve', b, 1n), /NonTransferable/)
  await assert.rejects(call('transferFrom', a, b, 1n), /NonTransferable/)
  assert.equal(await call('allowance', a, b), 0n)
  assert.equal(await call('balanceOf', a), 1n)
  assert.equal(await call('balanceOf', b), 1n)
  assert.equal(await call('totalSupply'), 5n)
})
