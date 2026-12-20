// SPDX-License-Identifier: GPL-3.0-only
// Browser-safe. Only the pinned receipt path, the public reference and local
// code are consulted. The header checkpoint must be trusted independently.
import { createMPTFromProof, createMerkleProof } from '@ethereumjs/mpt'
import { Interface, decodeRlp, encodeRlp, getAddress, getBytes, hexlify, isHexString, toBeHex } from 'ethers'
import sample from '../docs/real-launch.json' with { type: 'json' }
import bundled from '../docs/example/launch-proof.json' with { type: 'json' }

export const launchCheckpoint = Object.freeze({
  chainId: 97,
  height: 145080101,
  blockHash: '0xb688dcddb5b28607b2cc5f0a7ad2b3e90f68aa5f812c898f762f3fe12d24c091',
  root: '0xf6f4241fd987699a3e116913f68ec73ea7e9745bc8c7ff362bc33bc26d4e05a6',
  transactionIndex: 2,
  receiptLogIndex: 19,
  logIndex: 23, // Block-wide position checked during capture, absent from receipt bytes.
})
const event = new Interface([
  'event TokenCreated(uint256 requestId,uint256 indexed presetId,address indexed creator,address indexed token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,uint256 initialPrice,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address customData,address tokenModule,string tokenMetaUri,uint256 flags,bytes encodedTags)',
])
function check(ok, reason) {
  if (!ok) throw Error(reason)
}

// Receipt-trie keys are un-hashed RLP integers. Zero becomes 0x80.
export function receiptKey(index) {
  check(Number.isSafeInteger(index) && index >= 0, 'Invalid receipt index')
  return getBytes(encodeRlp(index === 0 ? '0x' : toBeHex(index)))
}

export function receiptLogs(bytes) {
  const raw = getBytes(bytes)
  // EIP-2718 types 1–4 all use the same four RLP fields as post-Byzantium
  // legacy receipts. The legacy representation has no leading type byte.
  check(raw.length > 0 && (raw[0] >= 0xc0 || (raw[0] >= 1 && raw[0] <= 4)), 'Unsupported receipt type')
  const body = raw[0] >= 0xc0 ? raw : raw.subarray(1)
  const fields = decodeRlp(body)
  check(Array.isArray(fields) && fields.length === 4 && encodeRlp(fields) === hexlify(body),
    'Noncanonical receipt')
  const [status, gas, bloom, logs] = fields
  check(status === '0x01' && isHexString(gas, true) && gas.length > 2 && !gas.startsWith('0x00') &&
    isHexString(bloom, 256) && Array.isArray(logs), 'Expected a successful receipt')
  return logs
}

function checkEvent(logs) {
  const { receiptLogIndex } = launchCheckpoint
  const matches = logs.filter(row => Array.isArray(row) && row.length === 3 &&
    getAddress(row[0]) === sample.core && row[1][0] === event.getEvent('TokenCreated').topicHash)
  check(matches.length === 1 && matches[0] === logs[receiptLogIndex], 'Missing or ambiguous OpenFour launch')
  const [address, topics, data] = matches[0]
  const args = event.decodeEventLog('TokenCreated', data, topics)
  const canonical = event.encodeEventLog('TokenCreated', args)
  const vault = sample.balances.find(x => x.role === 'vault')?.address
  check(topics.length === 4 && canonical.data === data && sample.launch.data === data &&
    topics.every((t, i) => t === canonical.topics[i] && t === sample.launch.topics[i]) &&
    args.token === sample.token && String(args.presetId) === sample.presetId && args.vault === vault &&
    args.name === sample.name && args.symbol === sample.symbol && String(args.maxSupply) === sample.totalSupply,
    'OpenFour launch fields differ from the public reference')
  return { core: getAddress(address), token: args.token, presetId: String(args.presetId) }
}

export async function verifyLaunchProof(evidence = bundled) {
  const { height, blockHash, root, transactionIndex, logIndex } = launchCheckpoint
  check(evidence && Object.keys(evidence).length === Object.keys(launchCheckpoint).length + 1 &&
    Object.hasOwn(evidence, 'proof') && Object.entries(launchCheckpoint).every(([k, v]) =>
      Object.hasOwn(evidence, k) && evidence[k] === v), 'Unexpected launch checkpoint')
  check(sample.chainId === 97 && sample.launch.blockNumber === height && sample.launch.blockHash === blockHash &&
    sample.launch.logIndex === logIndex, 'Unexpected OpenFour reference')
  const { proof } = evidence
  check(Array.isArray(proof) && proof.length === 3 &&
    proof.every(x => typeof x === 'string' && x.length <= 65536 && isHexString(x, true)), 'Malformed receipt path')
  const key = receiptKey(transactionIndex)
  // The EthereumJS constructor checks the first node against the supplied root.
  // Recreating the path also rejects unused, reordered or duplicated nodes.
  const trie = await createMPTFromProof(proof.map(x => getBytes(x)), { root: getBytes(root), useKeyHashing: false })
  const raw = await trie.get(key, true)
  check(raw !== null, 'Missing launch receipt')
  const canonical = await createMerkleProof(trie, key)
  check(canonical.length === proof.length && canonical.every((node, i) => hexlify(node) === proof[i]),
    'Noncanonical receipt path')
  return { height, blockHash, root, ...checkEvent(receiptLogs(raw)), logIndex }
}

export function alteredLaunchProof() {
  const proof = [...bundled.proof]
  // Flip one bit in the vault address inside the actual TokenCreated data.
  const vault = sample.balances.find(x => x.role === 'vault').address.slice(2).toLowerCase()
  const data = sample.launch.data.slice(2)
  const leaf = proof.at(-1)
  const start = leaf.indexOf(data)
  const offset = data.indexOf(vault)
  check(start > 0 && offset > 0, 'Missing vault in receipt')
  const i = start + offset
  proof[proof.length - 1] = leaf.slice(0, i) + (parseInt(leaf[i], 16) ^ 1).toString(16) + leaf.slice(i + 1)
  return { ...bundled, proof }
}
