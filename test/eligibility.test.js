// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict'
import { after, mock, test } from 'node:test'
import { getAddress, toBeHex, ZeroAddress, ZeroHash } from 'ethers'
import { authenticate, challenge, readEligibility } from '../server/eligibility.js'

// No private keys or signatures. The positive path below is for mocked balance
// reads only. Successful authentication and recovery of a different valid signer
// remain untested. Every RPC is a test double and network access is forbidden.
const noNetwork = mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'))
after(() => {
  noNetwork.mock.restore()
  assert.equal(noNetwork.mock.callCount(), 0)
})

const rawAddress = '0x' + 'ab'.repeat(20) // A synthetic address with no wallet behind this test.
const address = getAddress(rawAddress)
const origin = 'https://canary.example:43181'
const room = '0x' + 'a1'.repeat(32)
const commitment = '987654321'
const now = Date.parse('2026-12-19T08:00:00.000Z')
const ticket = () => challenge(origin, room, commitment, rawAddress, now)

// Independent fixtures for the room's eligibility block, distinct from the
// later storage-proof checkpoint for the pool and vault.
const token = '0x54cFa364f251c062cd018216Ba26fa99b5868bEE'
const tag = '0x8a5bf36' // 145080118
const hash = '0xf7140acf9ff8269f75ff229397638f0ff5ae9492354ab198a42cf0c8f98ed52e'
const balance = 10n ** 18n + 1n
const providers = ['https://bsc-testnet.publicnode.com', 'https://bnb-testnet.api.onfinality.io/public']
const expected = [
  ['eth_chainId', []],
  ['eth_getBlockByNumber', [tag, false]],
  ['eth_getCode', [address, tag]],
  ['eth_call', [{ to: token, data: '0x70a08231' + rawAddress.slice(2).padStart(64, '0') }, tag]],
]

function mocks(override = {}) {
  const calls = [[], []]
  const read = async (url, method, params) => {
    const index = providers.indexOf(url)
    assert.notEqual(index, -1, 'unexpected RPC endpoint')
    assert.deepEqual([method, params], expected[calls[index].length])
    calls[index].push([method, params])
    const replies = {
      eth_chainId: '0x61',
      eth_getBlockByNumber: { number: tag, hash },
      eth_getCode: '0x',
      eth_call: toBeHex(balance, 32)
    }
    const result = index === 1 && Object.hasOwn(override, method) ? override[method] : replies[method]
    if (result instanceof Error) throw result
    return result
  }
  return { read, calls }
}

test('Eligibility | challenge binds origin, address, room, commitment, token and checkpoint', () => {
  const t = ticket()
  assert.match(t.nonce, /^[0-9a-f]{36}$/)
  assert.notEqual(ticket().nonce, t.nonce)
  assert.equal(t.expires, now + 300000)
  assert.equal(t.address, address)
  assert.equal(t.roomId, room)
  assert.equal(t.commitment, commitment)
  assert.deepEqual(t.message.split('\n'), [
    'canary.example:43181 wants you to sign in with your Ethereum account:', address, '',
    'Enroll one Canary test credential. No transfer or token approval.', '',
    'URI: ' + origin + '/room.html', 'Version: 1', 'Chain ID: 97', 'Nonce: ' + t.nonce,
    'Issued At: 2026-12-19T08:00:00.000Z', 'Expiration Time: 2026-12-19T08:05:00.000Z',
    'Resources:', '- urn:canary:room:' + room, '- urn:canary:commitment:' + commitment,
    '- urn:canary:token:' + token, '- urn:canary:block:' + hash
  ])
})

test('Eligibility | invalid enrollment fields and zero addresses are rejected locally', async () => {
  assert.throws(() => challenge(origin + '/path', room, commitment, address), /Invalid enrollment context/)
  assert.throws(() => challenge(origin, room.slice(2), commitment, address), /Invalid enrollment context/)
  assert.throws(() => challenge(origin, room, '0', address), /Invalid enrollment context/)
  assert.throws(() => challenge(origin, room, commitment, ZeroAddress), /Zero address/)
  const { calls, read } = mocks()
  await assert.rejects(readEligibility(ZeroAddress, read), /Zero address/)
  await assert.rejects(readEligibility('invalid', read), /invalid address/)
  assert.deepEqual(calls, [[], []])
})

test('Eligibility | outside the five-minute window even an empty input fails the time check', () => {
  const t = ticket()
  for (const at of [now - 1, t.expires, t.expires + 1]) {
    assert.throws(() => authenticate(t, '0x', at), /Expired sign-in challenge/)
  }
})

test('Eligibility | from issuance until expiry malformed input fails signature parsing, no signing', () => {
  const t = ticket()
  for (const at of [now, t.expires - 1]) {
    assert.throws(() => authenticate(t, '0x', at), { code: 'INVALID_ARGUMENT', shortMessage: 'invalid raw signature length' })
  }
})

test('Eligibility | both providers must confirm the same positive uint256 at the pinned block', async () => {
  const { read, calls } = mocks()
  assert.equal(await readEligibility(rawAddress, read), balance)
  assert.deepEqual(calls, [expected, expected])
})

test('Eligibility | reject the wrong chain, block number or block hash before account reads', async () => {
  for (const [override, reason, count] of [
    [{ eth_chainId: '0x38' }, /Wrong network/, 1],
    [{ eth_getBlockByNumber: { number: '0x8a5bf35', hash } }, /Block mismatch/, 2],
    [{ eth_getBlockByNumber: { number: tag, hash: ZeroHash } }, /Block mismatch/, 2]
  ]) {
    const { calls, read } = mocks(override)
    await assert.rejects(readEligibility(rawAddress, read), reason)
    assert.equal(calls[1].length, count)
  }
})

test('Eligibility | reject a contract account before requesting its token balance', async () => {
  const { read, calls } = mocks({ eth_getCode: '0x6000' })
  await assert.rejects(readEligibility(rawAddress, read), /Only EOA enrollment is supported/)
  assert.deepEqual(calls[1], expected.slice(0, 3))
})

test('Eligibility | reject a one-unit disagreement even above the safe integer range', async () => {
  const { read } = mocks({ eth_call: toBeHex(balance - 1n, 32) })
  await assert.rejects(readEligibility(rawAddress, read), /No agreed positive balance/)
})

test('Eligibility | two identical zero balances do not qualify', async () => {
  const { read, calls } = mocks()
  const zero = async (...args) => {
    const result = await read(...args)
    return args[1] === 'eth_call' ? ZeroHash : result
  }
  await assert.rejects(readEligibility(rawAddress, zero), /No agreed positive balance/)
  assert.deepEqual(calls, [expected, expected])
})

test('Eligibility | fail closed on one unavailable provider, pruned history or empty call data', async () => {
  for (const [override, reason] of [
    [{ eth_chainId: Error('RPC unavailable') }, /RPC unavailable/],
    [{ eth_call: Error('Historical read unavailable') }, /Historical read unavailable/],
    [{ eth_call: '0x' }, /could not decode result data/]
  ]) {
    await assert.rejects(readEligibility(rawAddress, mocks(override).read), reason)
  }
})
