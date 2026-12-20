// SPDX-License-Identifier: GPL-3.0-only
// Default: verify the bundled witness offline. --live: reconstruct it in memory
// using two independent RPC endpoints. --emit prints only the resulting path.
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'
import { createMPT, createMerkleProof } from '@ethereumjs/mpt'
import { concat, encodeRlp, getAddress, getBytes, hexlify, isHexString, toBeHex, toQuantity } from 'ethers'
import { alteredLaunchProof, launchCheckpoint, receiptKey, verifyLaunchProof } from '../src/launch-proof.js'
import sample from '../docs/real-launch.json' with { type: 'json' }
import bundled from '../docs/example/launch-proof.json' with { type: 'json' }

const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet.publicnode.com']
const { height, blockHash, root, transactionIndex, receiptLogIndex, logIndex } = launchCheckpoint
const tag = toQuantity(height)
function ensure(ok) { if (!ok) throw Error('Evidence mismatch') }
const integer = x => BigInt(x) === 0n ? '0x' : toBeHex(BigInt(x))

export function encodeReceipt(receipt) {
  const type = BigInt(receipt.type ?? 0)
  const status = BigInt(receipt.status)
  ensure(type >= 0n && type <= 4n && (status === 1n || status === 0n) && isHexString(receipt.logsBloom, 256))
  const logs = receipt.logs.map(({ address, topics, data }) => {
    ensure(isHexString(address, 20) && topics.every(t => isHexString(t, 32)) && isHexString(data, true))
    return [address, topics, data]
  })
  const body = encodeRlp([integer(status), integer(receipt.cumulativeGasUsed), receipt.logsBloom, logs])
  return getBytes(type === 0n ? body : concat([toBeHex(type), body]))
}

async function capture(endpoint) {
  const read = async (method, params = []) => {
    const res = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(16000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method, params, id: 1 }),
    })
    ensure(res.ok)
    const json = await res.json()
    ensure(json.id === 1 && !json.error && json.result != null)
    return json.result
  }
  ensure(Number(await read('eth_chainId')) === launchCheckpoint.chainId)
  const block = await read('eth_getBlockByNumber', [tag, false])
  ensure(block.number === tag && block.hash === blockHash && block.receiptsRoot === root &&
    block.transactions.length === 4 && block.transactions[transactionIndex] === sample.launch.tx)
  let receipts
  try {
    receipts = await read('eth_getBlockReceipts', [tag])
  } catch {
    // Some nodes expose only per-transaction reads. This block has four entries.
    receipts = []
    for (const hash of block.transactions) receipts.push(await read('eth_getTransactionReceipt', [hash]))
  }
  ensure(Array.isArray(receipts) && receipts.length === block.transactions.length)
  receipts.sort((a, b) => Number(a.transactionIndex) - Number(b.transactionIndex))
  const trie = await createMPT({ useKeyHashing: false })
  let nextLog = 0
  for (const [i, receipt] of receipts.entries()) {
    ensure(Number(receipt.transactionIndex) === i && receipt.transactionHash === block.transactions[i] &&
      receipt.blockNumber === tag && receipt.blockHash === blockHash)
    for (const [j, log] of receipt.logs.entries()) {
      ensure(!log.removed && log.blockHash === blockHash && log.blockNumber === tag &&
        log.transactionHash === receipt.transactionHash && Number(log.transactionIndex) === i &&
        Number(log.logIndex) === nextLog)
      if (i === transactionIndex && j === receiptLogIndex) {
        ensure(nextLog === logIndex && getAddress(log.address) === sample.core &&
          isDeepStrictEqual(log.topics, sample.launch.topics) && log.data === sample.launch.data)
      }
      nextLog++
    }
    await trie.put(receiptKey(i), encodeReceipt(receipt))
  }
  ensure(hexlify(trie.root()) === root)
  const nodes = await createMerkleProof(trie, receiptKey(transactionIndex))
  return { ...launchCheckpoint, proof: nodes.map(node => hexlify(node)) }
}

async function run(mode) {
  ensure(['--live', '--emit', undefined].includes(mode) && process.argv.length <= 3)
  let evidence = bundled
  if (mode) {
    const [a, b] = await Promise.all(endpoints.map(capture))
    ensure(isDeepStrictEqual(a, b))
    evidence = a
    if (mode === '--live') ensure(isDeepStrictEqual(evidence, bundled))
  }
  const result = await verifyLaunchProof(evidence)
  if (mode === '--emit') return evidence
  let tamperRejected = false
  try { await verifyLaunchProof(alteredLaunchProof()) } catch { tamperRejected = true }
  ensure(tamperRejected)
  return { ...result, proofNodes: evidence.proof.length, tamperRejected, mode: mode ? 'two RPCs' : 'offline' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(await run(process.argv[2]), null, 2)) }
  catch {
    // Never log RPC payloads, other transactions or provider errors.
    console.error('Launch proof check failed. Inspect the pinned fixture or availability of the two BSC testnet endpoints.')
    process.exitCode = 1
  }
}
