// No signer or user address. Only public BSC testnet data leaves this process.
import { Interface, isHexString, keccak256, toQuantity } from 'ethers'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { OPENFOUR, TOKEN_CREATED_TOPIC, decodeLaunch } from '../src/launch.js'

const officialEndpoint = 'https://bsc-testnet-dataseed.bnbchain.org'
const publicNodeEndpoint = 'https://bsc-testnet.publicnode.com'
const methods = new Interface([
  'function openFourCore() view returns (address)',
  'function openFourTool() view returns (address)',
  'function registry() view returns (address)',
  'function isPresetActive(uint256) view returns (bool)',
  'function getPresetIdsCount() view returns (uint256)',
  'function tokens(address) view returns (uint32 version,address creator,uint256 presetId,address token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address tokenModule,address customData,uint256 createBlock,bool exists,bool paused,bool antiSniperEnabled)',
])
let nextId = 0
async function jsonRpc(endpoint, method, params = []) {
  const id = ++nextId
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const payload = await response.json()
  if (payload.error || payload.id !== id || payload.result == null) {
    throw new Error(method + ' failed: ' + (payload.error?.message || 'missing or invalid result'))
  }
  return payload.result
}

export async function readLaunch({ block, tx, publicnode } = {}, request) {
  const endpoint = publicnode ? publicNodeEndpoint : officialEndpoint
  const rpc = request ?? jsonRpc.bind(null, endpoint)
  if (block != null && !/^[1-9][0-9]{0,14}$/.test(block)) throw new Error('Expected decimal --block')
  if (tx != null && !isHexString(tx, 32)) throw new Error('Expected 32-byte public --tx hash')
  const chainId = Number(await rpc('eth_chainId'))
  if (chainId !== OPENFOUR.chainId) throw new Error('Unexpected chain')
  const finalized = await rpc('eth_getBlockByNumber', ['finalized', false])
  const blockNumber = Number(block ?? finalized.number)
  if (blockNumber > Number(finalized.number)) throw new Error('Block is not finalized')
  const tag = toQuantity(blockNumber)
  const snap = block ? await rpc('eth_getBlockByNumber', [tag, false]) : finalized
  if (Number(snap.number) !== blockNumber || !isHexString(snap.hash, 32)) throw new Error('Invalid block response')
  async function query(to, name, ...args) {
    const data = methods.encodeFunctionData(name, args)
    const raw = await rpc('eth_call', [{ to, data }, tag])
    return methods.decodeFunctionResult(name, raw)
  }
  const { registry, presetId } = OPENFOUR
  const [core] = await query(registry, 'openFourCore')
  const [tools] = await query(registry, 'openFourTool')
  if (core !== OPENFOUR.core || tools !== OPENFOUR.tools) throw new Error('Deployment differs from published developer source')
  const [coreRegistry] = await query(core, 'registry')
  const [active] = await query(registry, 'isPresetActive', presetId)
  const [count] = await query(registry, 'getPresetIdsCount')
  const code = await rpc('eth_getCode', [core, tag])
  if (registry !== coreRegistry || !active || !count || code === '0x') throw new Error('Core or preset check failed')
  const report = {
    evidence: 'Read-only OpenFour developer-source configuration on BSC testnet',
    endpoint, chainId, blockNumber, blockHash: snap.hash,
    blockTime: new Date(Number(snap.timestamp) * 1000).toISOString(),
    registry, core, tools, coreRegistry, coreBytecodeHash: keccak256(code),
    presetId, presetActive: active, presetCount: count.toString(),
  }
  if (tx) {
    const receipt = await rpc('eth_getTransactionReceipt', [tx])
    if (receipt.transactionHash.toLowerCase() !== tx.toLowerCase() || Number(receipt.status) !== 1 ||
        Number(receipt.blockNumber) > blockNumber) throw new Error('Expected successful transaction at or before the snapshot')
    const inclusion = await rpc('eth_getBlockByNumber', [receipt.blockNumber, false])
    if (receipt.blockHash !== inclusion.hash || !inclusion.transactions.includes(receipt.transactionHash)) {
      throw new Error('Receipt is absent from canonical block')
    }
    const filtered = receipt.logs.filter(l => l.address.toLowerCase() === core.toLowerCase() &&
      l.topics[0] === TOKEN_CREATED_TOPIC)
    if (filtered.length !== 1) throw new Error('Expected exactly one matching OpenFour TokenCreated event')
    const [raw] = filtered
    if (raw.blockHash !== inclusion.hash || raw.transactionHash !== receipt.transactionHash ||
        raw.blockNumber !== receipt.blockNumber) throw new Error('Inconsistent log provenance')
    const launch = decodeLaunch({ ...raw, chainId, blockNumber: Number(raw.blockNumber) })
    if (launch.presetId !== presetId) throw new Error('Expected a Bonding V1 launch')
    const cfg = await query(core, 'tokens', launch.token)
    if (!cfg.exists || cfg.token !== launch.token || cfg.presetId.toString() !== launch.presetId ||
        cfg.createBlock !== BigInt(launch.blockNumber) || cfg.vault !== launch.vault ||
        cfg.quoteAsset !== launch.quoteAsset || cfg.name !== launch.name || cfg.symbol !== launch.symbol) {
      throw new Error('Launch event does not match Core runtime state')
    }
    report.checkedLaunch = { tx, ...launch }
  }
  return report
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: {
      block: { type: 'string' }, tx: { type: 'string' }, publicnode: { type: 'boolean' },
    } })
    console.log(JSON.stringify(await readLaunch(values), null, 2))
  } catch (error) {
    console.error('BSC testnet read failed:', error.cause?.message || error.message)
    process.exitCode = 1
  }
}
