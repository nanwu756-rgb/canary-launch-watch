// SPDX-License-Identifier: GPL-3.0-only
// Public testnet contracts only. This module accepts no wallet or user address.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { token, pool, vault, poolKey, vaultKey, storageSlot, proxyCode, sampleBlock, sampleRoot, verifyBalance, ensure } from '../src/state-proof.js'
export { sampleRoot, verifyBalance }
import { Interface, getAddress, keccak256, toQuantity } from 'ethers'

const bnb = 'https://bsc-testnet-dataseed.bnbchain.org'
const publicnode = 'https://bsc-testnet.publicnode.com'
const abi = new Interface([
  'function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)',
  'function token0() view returns (address)', 'function vault() view returns (address)',
])

async function batch(endpoint, calls) {
  const requests = calls.map(([method, params = []], i) => ({ jsonrpc: '2.0', id: i + 1, method, params }))
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(requests),
  })
  ensure(response.ok, endpoint + ' returned HTTP ' + response.status)
  const messages = await response.json()
  ensure(Array.isArray(messages) && messages.length === calls.length, 'Unexpected batch response')
  return requests.map(({ id, method }) => {
    const item = messages.find(msg => msg.id === id)
    ensure(item && item.result != null && !item.error, method + ' failed ' + (item?.error?.message || ''))
    return item.result
  })
}

async function freshProof() {
  // PublicNode may only serve proofs for a recent head. Take both reads in
  // one batch, discard crossed heads, then pin every subsequent call by height.
  for (let attempt = 0; attempt < 3; attempt++) {
    const [chainId, block, proof] = await batch(publicnode, [
      ['eth_chainId'], ['eth_getBlockByNumber', ['latest', false]],
      ['eth_getProof', [token, [poolKey, vaultKey], 'latest']],
    ])
    ensure(Number(chainId) === 97 && getAddress(proof.address) === token, 'Wrong chain or token')
    if (block.stateRoot === keccak256(proof.accountProof[0])) return { block, proof }
  }
  throw Error('RPC head changed during proof capture. Retry later.')
}

async function crossCheck(endpoint, block) {
  const tag = toQuantity(block.number)
  for (let attempt = 0; attempt < 8; attempt++) {
    const [chainId, finalized] = await batch(endpoint, [['eth_chainId'], ['eth_getBlockByNumber', ['finalized', false]]])
    ensure(Number(chainId) === 97, 'Wrong chain')
    if (Number(finalized.number) >= Number(tag)) break
    ensure(attempt < 7, 'Block not finalized')
    await wait(1200)
  }
  const call = (to, method, ...args) => ['eth_call', [{ to, data: abi.encodeFunctionData(method, args) }, tag]]
  const [header, code, poolCode, vaultCode, token0, vaultAddr, decimals, p, v, slotP, slotV] =
    await batch(endpoint, [
      ['eth_getBlockByNumber', [tag, false]], ...[token, pool, vault].map(a => ['eth_getCode', [a, tag]]),
      call(pool, 'token0'), call(token, 'vault'), call(token, 'decimals'),
      call(token, 'balanceOf', pool), call(token, 'balanceOf', vault),
      ['eth_getStorageAt', [token, poolKey, tag]], ['eth_getStorageAt', [token, vaultKey, tag]],
    ])
  ensure(header.number === tag && header.hash === block.hash && header.stateRoot === block.stateRoot &&
    header.timestamp === block.timestamp, 'Providers disagree on block')
  ensure(code === proxyCode && poolCode !== '0x' && vaultCode !== '0x' &&
    abi.decodeFunctionResult('token0', token0)[0] === token &&
    abi.decodeFunctionResult('vault', vaultAddr)[0] === vault && BigInt(decimals) === 18n, 'Unexpected contract')
  ensure(BigInt(p) === BigInt(slotP) && BigInt(v) === BigInt(slotV), 'Storage and balanceOf disagree')
  return { poolBalance: BigInt(p).toString(), vaultBalance: BigInt(v).toString() }
}

export async function probeBalance() {
  const { block, proof } = await freshProof()
  const providers = [publicnode, bnb]
  const [a, b] = await Promise.all(providers.map(url => crossCheck(url, block)))
  ensure(a.poolBalance === b.poolBalance && a.vaultBalance === b.vaultBalance, 'Providers disagree on balances')
  function nodes(key, amount) {
    const entry = proof.storageProof.find(item => BigInt(item.key) === BigInt(key))
    ensure(entry && BigInt(entry.value).toString() === amount, 'Proof response and balanceOf disagree')
    return entry.proof
  }
  const sample = {
    chainId: 97, blockNumber: Number(block.number), blockHash: block.hash,
    blockTime: new Date(Number(block.timestamp) * 1000).toISOString(), stateRoot: block.stateRoot,
    token, pool, vault, decimals: 18, ...a, storageSlot, poolKey, vaultKey, proxyCodeHash: keccak256(proxyCode),
    providers, accountProof: proof.accountProof, poolProof: nodes(poolKey, a.poolBalance),
    vaultProof: nodes(vaultKey, a.vaultBalance)
  }
  await verifyBalance(sample, block.stateRoot)
  return sample
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = process.argv.slice(2)
    ensure(!options.length || options.length === 1 && options[0] === '--live', 'Usage: node scripts/probe-balance.js [--live]')
    if (options.length) console.log(JSON.stringify(await probeBalance(), null, 2))
    else {
      const sample = JSON.parse(await readFile(new URL('../docs/state-proof.json', import.meta.url), 'utf8'))
      const result = await verifyBalance(sample, sampleRoot)
      console.log(JSON.stringify({ verified: true, chainId: 97, ...sampleBlock, stateRoot: sampleRoot,
        token, pool, vault, ...result }, null, 2))
    }
  } catch (error) {
    console.error('TSLAM41395 balance check failed:', error.cause?.message || error.message)
    process.exitCode = 1
  }
}
