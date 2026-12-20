// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAddressFromString } from '@ethereumjs/util'
import { ZeroAddress, getBytes, hexlify, id } from 'ethers'
import { Identity } from '@semaphore-protocol/core/identity'
import { replayLedger, runLocalConstructor } from '../scripts/ledger.js'

const room = '0x' + '11'.repeat(32)
const members = ['1', '10', '2'] // default JS lexicographic order
const holders = [
  '0xEdBaDAFddEaA08947884fF0F215cE93eE1826102',
  '0xea394d975BC6f98485A8540c27da5e56986f1786',
  '0xC95Bc5b38555577EAa0F9A33d29f9759392FFf3B'
]
const field = '21888242871839275222246405745257275088548364400416034343698204186575808495617'

test('RoomPass replay is JSON-safe, reproducible and tied to the invitation room', async () => {
  const replay = await replayLedger(room, members)
  assert.match(replay.codeHash, /^0x[0-9a-f]{64}$/)
  assert.deepEqual(replay, { codeHash: replay.codeHash, totalSupply: 3, balances: [1, 1, 1], holders })
  assert.deepEqual(await replayLedger(room, members), JSON.parse(JSON.stringify(replay)))
  const other = await replayLedger(id('another invitation room'), members)
  assert.equal(other.codeHash, replay.codeHash)
  assert.equal(other.holders.some(h => holders.includes(h)), false)
})

test('RoomPass reads one unit for each of eight independent Semaphore commitments', async () => {
  const roster = Array.from({ length: 8 }, () => String(new Identity().commitment)).sort()
  const pending = replayLedger(room, roster)
  roster.fill('0')
  const replay = await pending
  assert.equal(replay.totalSupply, 8)
  assert.equal(new Set(replay.holders).size, 8)
  assert.deepEqual(replay.balances, Array(8).fill(1))
})

test('RoomPass replay rejects malformed, noncanonical, duplicate and out-of-range inputs', async () => {
  for (const invalid of [null, room.slice(2), room + '00', room.slice(0, -1) + 'z', [room]]) {
    await assert.rejects(replayLedger(invalid, members), /Invalid room ID/)
  }
  for (const roster of [null, {}, [], ['1', '2'], Array(9).fill('1')]) {
    await assert.rejects(replayLedger(room, roster), /Expected 3–8/)
  }
  for (const bad of ['0', '-1', '01', '0x1', '1 ', 1, 1n, field, '9'.repeat(78), null, undefined]) {
    await assert.rejects(replayLedger(room, ['1', '2', bad]), /commitment/)
  }
  for (const roster of [['1', '2', '10'], ['1', '2', '2'], new Array(3)]) {
    await assert.rejects(replayLedger(room, roster), /commitment/)
  }
})

test('Solidity independently rejects invalid supply, invalid fields and duplicate holders', async () => {
  await assert.rejects(runLocalConstructor(room, [1, 2]), /InvalidSize/)
  await assert.rejects(runLocalConstructor(room, [1, 2, 3, 4, 5, 6, 7, 8, 9]), /InvalidSize/)
  await assert.rejects(runLocalConstructor(room, [0, 1, 2]), /InvalidCommitment/)
  await assert.rejects(runLocalConstructor(room, [1, 2, field]), /InvalidCommitment/)
  await assert.rejects(runLocalConstructor(room, [1, 2, 1]), /DuplicateHolder/)
})

test('A synthetic holder cannot transfer, grant allowances or mint after construction', async () => {
  const { evm, abi, to } = await runLocalConstructor(room, members)
  const [a, b] = holders
  // Use a synthetic funded label as the caller. These are plain in-memory calls.
  const caller = createAddressFromString(a)
  const call = async (method, args = []) => {
    const data = getBytes(abi.encodeFunctionData(method, args))
    const { execResult } = await evm.runCall({ to, caller, data })
    if (execResult.exceptionError) throw new Error(abi.parseError(hexlify(execResult.returnValue)).name)
    return abi.decodeFunctionResult(method, execResult.returnValue)[0]
  }
  assert.equal(await call('balanceOf', [a]), 1n)
  assert.equal(await call('balanceOf', [ZeroAddress]), 0n)
  assert.equal(await call('balanceOf', ['0x' + 'ab'.repeat(20)]), 0n)
  assert.equal(await call('decimals'), 0n)
  await assert.rejects(call('transfer', [b, 1]), /NonTransferable/)
  await assert.rejects(call('approve', [b, 1]), /NonTransferable/)
  await assert.rejects(call('transferFrom', [a, b, 1]), /NonTransferable/)
  assert.equal(await call('allowance', [a, b]), 0n)
  assert.equal(await call('balanceOf', [a]), 1n)
  assert.equal(await call('balanceOf', [b]), 1n)
  assert.equal(await call('totalSupply'), 3n)
  const methods = abi.fragments.filter(f => f.type === 'function').map(f => f.name).sort()
  assert.deepEqual(methods, ['allowance', 'approve', 'balanceOf', 'decimals', 'name', 'symbol',
    'totalSupply', 'transfer', 'transferFrom'])
})
