// SPDX-License-Identifier: GPL-3.0-only
// Read-only verification of a *previously deployed* WATCH cohort. Neither
// provider receives a roster file, credentials, constructor input or signatures.
import { isDeepStrictEqual } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import { getAddress, getCreateAddress, isHexString, ZeroAddress, ZeroHash } from 'ethers'
import { requireThat } from '../src/policy.js'
import { validateEntries } from '../src/watch.js'
import { allocation, buildWatch, initData } from './watch-evm.js'

const endpoints = ['https://bsc-testnet.publicnode.com', 'https://bnb-testnet.api.onfinality.io/public']

async function rpc(endpoint, method, params) {
  // Pace historical RPC reads on each provider. Never retry as a latest-state read.
  await wait(500)
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  })
  requireThat(response.ok, 'WATCH provider unavailable')
  const reply = await response.json()
  requireThat(reply?.jsonrpc === '2.0' && reply.id === 1 && !reply.error && reply.result != null,
    'WATCH historical read unavailable: ' + method)
  return reply.result
}

function quantity(value) {
  requireThat(typeof value === 'string' && /^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/.test(value),
    'Invalid RPC quantity')
  return BigInt(value)
}

async function inspect(batch, tx, endpoint, read) {
  const ask = (method, params = []) => read(endpoint, method, params)
  requireThat(quantity(await ask('eth_chainId')) === 97n, 'Wrong WATCH chain')
  const receipt = await ask('eth_getTransactionReceipt', [tx])
  requireThat(receipt?.transactionHash === tx && receipt.status === '0x1' && receipt.to === null,
    'Expected a successful direct deployment')
  const { blockNumber: tag, blockHash, transactionIndex } = receipt
  const height = Number(quantity(tag))
  const index = Number(quantity(transactionIndex))
  requireThat(Number.isSafeInteger(height) && height > 0 && Number.isSafeInteger(index) &&
    isHexString(blockHash, 32) && blockHash !== ZeroHash, 'Invalid deployment checkpoint')
  const finalized = await ask('eth_getBlockByNumber', ['finalized', false])
  requireThat(isHexString(finalized?.hash, 32) && finalized.hash !== ZeroHash &&
    quantity(finalized.number) >= BigInt(height) &&
    (finalized.number !== tag || finalized.hash === blockHash), 'Deployment not finalized')
  const block = await ask('eth_getBlockByNumber', [tag, false])
  requireThat(block.number === tag && block.hash === blockHash && Array.isArray(block.transactions) &&
    block.transactions[index] === tx, 'Deployment absent from canonical block')

  const creation = await ask('eth_getTransactionByHash', [tx])
  requireThat(creation?.hash === tx && creation.to === null && creation.chainId === '0x61' &&
    creation.value === '0x0' && creation.blockNumber === tag && creation.blockHash === blockHash &&
    creation.transactionIndex === transactionIndex && creation.input === initData(batch),
    'Unexpected WATCH creation transaction')
  const from = getAddress(creation.from)
  const nonce = quantity(creation.nonce)
  const token = getAddress(receipt.contractAddress)
  requireThat(from !== ZeroAddress && getAddress(receipt.from) === from &&
    token === getCreateAddress({ from, nonce }), 'Deployment address mismatch')

  // All runtime checks and view calls refer to the end of the creation block.
  const build = buildWatch()
  const code = address => ask('eth_getCode', [address, tag])
  const call = (name, ...args) => ask('eth_call', [
    { to: token, data: build.iface.encodeFunctionData(name, args) }, tag
  ])
  requireThat(await code(token) === build.token, 'WATCH token runtime mismatch')
  const encoded = await call('snapshot')
  const decoded = build.iface.decodeFunctionResult('snapshot', encoded)
  requireThat(build.iface.encodeFunctionResult('snapshot', decoded) === encoded, 'Noncanonical WATCH snapshot')
  const total = await call('totalSupply')
  requireThat(isHexString(total, 32) && BigInt(total) === BigInt(batch.entries.length), 'Unexpected WATCH supply')
  const meta = allocation(batch, token, encoded, total, { tx, height, blockHash })
  requireThat(await code(meta.ledger.verifier) === build.verifier, 'WATCH verifier runtime mismatch')
  for (const holder of meta.ledger.holders) {
    requireThat(await code(holder) === build.seat, 'WATCH seat runtime mismatch')
    const amount = await call('balanceOf', holder)
    requireThat(isHexString(amount, 32) && BigInt(amount) === 1n, 'Unexpected WATCH seat balance')
  }
  return { meta, from, nonce, index }
}

// Finalized heads may advance independently. Both must cover the deployment,
// and the normalized deployment facts and allocation must agree exactly.
export async function liveWatch(batch, tx, read = rpc) {
  requireThat(isHexString(tx, 32) && tx !== ZeroHash, 'Expected WATCH deployment hash')
  const copy = structuredClone(batch)
  await validateEntries(copy)
  const [a, b] = await Promise.all(endpoints.map(url => inspect(copy, tx.toLowerCase(), url, read)))
  requireThat(isDeepStrictEqual(a, b), 'WATCH providers disagree')
  return a.meta
}
