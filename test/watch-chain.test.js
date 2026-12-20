// SPDX-License-Identifier: GPL-3.0-only
// Real local enrollment proofs, synthetic deployment and two in-memory RPC views.
import { after, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { getAddress, getCreateAddress, id, toBeHex, toQuantity, ZeroHash } from 'ethers'
import batch from '../docs/example/watch-batch.json' with { type: 'json' }
import { liveWatch } from '../scripts/watch-chain.js'
import { allocation, buildWatch, initData } from '../scripts/watch-evm.js'
import { LIVE_WATCH } from '../src/watch.js'

const noNetwork = mock.method(globalThis, 'fetch', () => assert.fail('Offline test only'))
after(async () => {
  await globalThis.curve_bn128?.terminate()
  assert.equal(noNetwork.mock.callCount(), 0)
})

const endpoints = ['https://bsc-testnet.publicnode.com', 'https://bnb-testnet.api.onfinality.io/public']
const tx = id('synthetic creation transaction')
const height = 150000000
const tag = toQuantity(height)
const blockHash = id('synthetic creation block')
const from = getAddress('0x' + 'aa'.repeat(20))
const token = getCreateAddress({ from, nonce: 2 })
const verifier = getCreateAddress({ from: token, nonce: 1 })
const members = batch.entries.map(e => e.member)
const holders = members.map((_, i) => getCreateAddress({ from: token, nonce: i + 2 }))
const build = buildWatch()
const input = initData(batch)
const snapshot = (ids = members, seats = holders, balances = members.map(() => 1)) =>
  build.iface.encodeFunctionResult('snapshot', [batch.round, verifier, seats, ids, balances])
const total = toBeHex(members.length, 32)

function fixture(change = () => {}) {
  const logs = [[], []]
  const views = endpoints.map((_, i) => ({
    chain: '0x61',
    finalized: { number: toQuantity(height + i), hash: i ? id('later block') : blockHash },
    block: { number: tag, hash: blockHash, transactions: [id('other transaction'), tx] },
    receipt: { transactionHash: tx, transactionIndex: '0x1', status: '0x1', from, to: null,
      contractAddress: token, blockHash, blockNumber: tag },
    creation: { hash: tx, from, to: null, nonce: '0x2', transactionIndex: '0x1', blockHash,
      blockNumber: tag, chainId: '0x61', value: '0x0', input },
    code: new Map([[token, build.token], [verifier, build.verifier], ...holders.map(a => [a, build.seat])]),
    snapshot: snapshot(), total, balances: holders.map(() => toBeHex(1, 32))
  }))
  change(views[1])
  async function read(endpoint, method, params) {
    const i = endpoints.indexOf(endpoint)
    assert.ok(i >= 0)
    const m = views[i]
    logs[i].push([method, ...params])
    switch (method) {
      case 'eth_chainId': assert.deepEqual(params, []); return m.chain
      case 'eth_getTransactionReceipt': assert.deepEqual(params, [tx]); return m.receipt
      case 'eth_getTransactionByHash': assert.deepEqual(params, [tx]); return m.creation
      case 'eth_getBlockByNumber':
        assert.deepEqual(params, [params[0] === 'finalized' ? 'finalized' : tag, false])
        return params[0] === 'finalized' ? m.finalized : m.block
      case 'eth_getCode':
        assert.equal(params[1], tag)
        return m.code.get(params[0])
      case 'eth_call': {
        const [{ to, data }, at] = params
        assert.equal(at, tag)
        assert.equal(to, token)
        const call = build.iface.parseTransaction({ data })
        if (call.name === 'snapshot') return m.snapshot
        if (call.name === 'totalSupply') return m.total
        assert.equal(call.name, 'balanceOf')
        return m.balances[holders.indexOf(call.args[0])]
      }
      default: assert.fail('Unexpected RPC method ' + method)
    }
  }
  return { read, logs }
}

test('both providers confirm the deployment and each seat at the pinned block', async () => {
  const { read, logs } = fixture()
  const meta = await liveWatch(batch, tx, read)
  assert.deepEqual(meta, allocation(batch, token, snapshot(), total, { tx, height, blockHash }))
  assert.equal(meta.mode, LIVE_WATCH)
  assert.deepEqual(logs[0], logs[1])
  assert.equal(logs[0].length, 9 + 2 * holders.length)
  assert.deepEqual(logs[0].filter(([method]) => method === 'eth_getCode').map(r => r[1]),
    [token, verifier, ...holders])
  assert.deepEqual(logs[0].filter(([method]) => method === 'eth_call').slice(2).map(r => r[1].data),
    holders.map(h => build.iface.encodeFunctionData('balanceOf', [h])))
})

test('rejects malformed input and invalid enrollment proof before any read', async () => {
  const { read, logs } = fixture()
  await assert.rejects(liveWatch(batch, ZeroHash, read), /deployment hash/)
  const invalid = structuredClone(batch)
  invalid.round = id('unrelated round')
  await assert.rejects(liveWatch(invalid, tx, read), /enrollment proof/)
  assert.deepEqual(logs, [[], []])
})

for (const [description, change, error] of [
  ['wrong chain', m => { m.chain = '0x38' }, /chain/],
  ['failed receipt', m => { m.receipt.status = '0x0' }, /direct deployment/],
  ['indirect deployment', m => { m.receipt.to = token }, /direct deployment/],
  ['missing finalized hash', m => { delete m.finalized.hash }, /not finalized/],
  ['unfinalized block', m => { m.finalized.number = toQuantity(height - 1) }, /not finalized/],
  ['wrong finalized hash', m => { m.finalized.number = tag }, /not finalized/],
  ['missing block inclusion', m => { m.block.transactions.reverse() }, /canonical block/],
  ['wrong sender', m => { m.receipt.from = verifier }, /address mismatch/],
  ['wrong nonce', m => { m.creation.nonce = '0x3' }, /address mismatch/],
  ['wrong contract', m => { m.receipt.contractAddress = verifier }, /address mismatch/],
  ['wrong transaction chain', m => { m.creation.chainId = '0x38' }, /creation transaction/],
  ['wrong block', m => { m.creation.blockHash = ZeroHash }, /creation transaction/],
  ['wrong index', m => { m.creation.transactionIndex = '0x0' }, /creation transaction/],
  ['nonzero value', m => { m.creation.value = '0x1' }, /creation transaction/],
  ['different constructor', m => { m.creation.input += '00' }, /creation transaction/],
  ['token code', m => m.code.set(token, '0x'), /token runtime/],
  ['verifier code', m => m.code.set(verifier, '0x'), /verifier runtime/],
  ['last seat code', m => m.code.set(holders.at(-1), '0x'), /seat runtime/],
  ['malformed snapshot', m => { m.snapshot += '00' }, /invalid length/],
  ['noncanonical snapshot', m => { m.snapshot += '00'.repeat(32) }, /Noncanonical/],
  ['changed member order', m => { m.snapshot = snapshot([...members].reverse()) }, /roster/],
  ['changed holder order', m => { m.snapshot = snapshot(members, [...holders].reverse()) }, /allocation/],
  ['incorrect supply', m => { m.total = ZeroHash }, /supply/],
  ['missing last balance', m => { m.balances[holders.length - 1] = ZeroHash }, /seat balance/],
  ['different internally consistent blocks', m => {
    m.block.hash = m.creation.blockHash = m.receipt.blockHash = id('other block')
  }, /providers disagree/]
]) {
  test('fails closed if the second provider returns ' + description, async () => {
    await assert.rejects(liveWatch(batch, tx, fixture(change).read), error)
  })
}
