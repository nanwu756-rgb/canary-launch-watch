// Only public contract reads. MORE is a separate team's OpenFour testnet fork.
// Source links, block selection, attribution and privacy limits in docs/REAL-LAUNCH.md.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { Interface, ZeroAddress, formatUnits, getAddress, isHexString, toQuantity } from 'ethers'
import { OPENFOUR, TOKEN_CREATED_TOPIC } from '../src/launch.js'

const endpoints = ['https://bsc-testnet.publicnode.com', 'https://bnb-testnet.api.onfinality.io/public']
const registry = getAddress('0xC7603FD7E6bE13c727063a515651981c69a0befa')
const core = getAddress('0xB969FcaE60ff652Dd59A014a89B16053D619e4ba')
const token = getAddress('0x54cFa364f251c062cd018216Ba26fa99b5868bEE')
const graduationTx = '0x750cfa5e44a7ef1d817b888da3edad0d90ba9bd649a3b483e812d857fb4fc7b1'
const launchTx = '0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3'
const blockNumber = 145080118
const tag = toQuantity(blockNumber)
const slot = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc'

// Independent receipt reader. It never adds third-party addresses to the app allowlist.
const abi = new Interface([
  'event TokenCreated(uint256 requestId, uint256 indexed presetId, address indexed creator, address indexed token, string name, string symbol, uint256 maxSupply, uint256 saleAmount, uint256 raiseAmount, uint256 initialPrice, address quoteAsset, address vault, address curveModule, address tradeModule, address migrateModule, address customData, address tokenModule, string tokenMetaUri, uint256 flags, bytes encodedTags)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'function openFourCore() view returns (address)',
  'function registry() view returns (address)',
  'function tokens(address) view returns (uint32 version,address creator,uint256 presetId,address token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address tokenModule,address customData,uint256 createBlock,bool exists,bool paused,bool antiSniperEnabled)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function token0() view returns (address)',
])
assert.equal(abi.getEvent('TokenCreated').topicHash, TOKEN_CREATED_TOPIC)

async function batch(endpoint, requests, attempt = 0) {
  if (requests.length > 2) {
    const first = await batch(endpoint, requests.slice(0, 2))
    return [...first, ...await batch(endpoint, requests.slice(2))]
  }
  // Public node providers apply request limits even to batched reads.
  await delay(1200)
  const body = requests.map(([method, ...params], id) => ({ jsonrpc: '2.0', id: id + 1, method, params }))
  const res = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' }, redirect: 'error',
    signal: AbortSignal.timeout(25000), body: JSON.stringify(body),
  })
  if (res.status === 429 && attempt === 0) {
    const wait = Number(res.headers.get('retry-after') || 8)
    if (wait > 0 && wait <= 60) {
      await delay(wait * 1000)
      return batch(endpoint, requests, attempt + 1)
    }
  }
  if (!res.ok) throw new Error(endpoint + ' HTTP ' + res.status + ' on ' + requests[0][0])
  const reply = await res.json()
  if (!Array.isArray(reply)) throw new Error(endpoint + ' ' + (reply.error?.message ?? 'expected RPC batch'))
  return body.map(({ id, method }) => {
    const answer = reply.find(r => r.id === id)
    if (answer?.result == null) throw new Error(endpoint + ' ' + method + ' ' + (answer?.error?.message ?? 'missing result'))
    return answer.result
  })
}

const call = (to, name, ...args) => ['eth_call', { to, data: abi.encodeFunctionData(name, args) }, tag]
const decode = (name, bytes) => abi.decodeFunctionResult(name, bytes)[0]
function checkReceipt(tx, receipt, block) {
  assert.equal(receipt.transactionHash, tx)
  assert.equal(Number(receipt.status), 1)
  assert.equal(receipt.blockHash, block.hash)
  assert.equal(receipt.blockNumber, block.number)
  assert.equal(block.transactions[Number(receipt.transactionIndex)], tx)
}
function logs(receipt, address, name) {
  const topic = abi.getEvent(name).topicHash
  return receipt.logs.filter(l => getAddress(l.address) === address && l.topics[0] === topic).map(log => {
    assert.equal(log.blockHash, receipt.blockHash)
    assert.equal(log.transactionHash, receipt.transactionHash)
    assert.equal(log.blockNumber, receipt.blockNumber)
    assert(!log.removed)
    const args = abi.decodeEventLog(name, log.data, log.topics)
    assert.deepEqual(abi.encodeEventLog(name, args), { topics: log.topics, data: log.data })
    return { log, args }
  })
}

async function capture(endpoint) {
  const [chain, registryCore, coreRegistry, rawConfig, issued, graduated] = await batch(endpoint, [
    ['eth_chainId'], call(registry, 'openFourCore'), call(core, 'registry'), call(core, 'tokens', token),
    ['eth_getTransactionReceipt', launchTx], ['eth_getTransactionReceipt', graduationTx],
  ])
  const chainId = Number(chain)
  assert.equal(chainId, OPENFOUR.chainId)
  assert.equal(decode('openFourCore', registryCore), core)
  assert.equal(decode('registry', coreRegistry), registry)
  const cfg = abi.decodeFunctionResult('tokens', rawConfig)
  assert(cfg.exists && cfg.token === token)
  const [birth, snap, ...impl] = await batch(endpoint, [
    ['eth_getBlockByNumber', toQuantity(cfg.createBlock), false],
    ['eth_getBlockByNumber', tag, false],
    ...[registry, core, OPENFOUR.registry, OPENFOUR.core].map(a => ['eth_getStorageAt', a, slot, tag]),
  ])
  assert.equal(Number(birth.number), 145080101)
  assert.equal(Number(snap.number), blockNumber)
  assert.equal(snap.hash, '0xf7140acf9ff8269f75ff229397638f0ff5ae9492354ab198a42cf0c8f98ed52e')
  assert(isHexString(snap.stateRoot, 32))
  checkReceipt(launchTx, issued, birth)
  checkReceipt(graduationTx, graduated, snap)
  const [registryImpl, coreImpl, sourceRegistryImpl, sourceCoreImpl] = impl.map(x => getAddress('0x' + x.slice(-40)))
  assert(registryImpl !== ZeroAddress && coreImpl !== ZeroAddress)
  assert.equal(registryImpl, sourceRegistryImpl)
  assert.equal(coreImpl, sourceCoreImpl)

  const events = logs(issued, core, 'TokenCreated').filter(({ args }) => args.token === token)
  assert.equal(events.length, 1)
  const [{ args, log }] = events
  for (const key of ['creator','presetId','name','symbol','maxSupply','saleAmount','raiseAmount','quoteAsset',
    'vault','curveModule','tradeModule','migrateModule','tokenModule','customData']) assert.equal(args[key], cfg[key], key)
  const { vault, name, symbol } = args
  const issuedToVault = logs(issued, token, 'Transfer').some(({ args: a }) =>
    a.from === ZeroAddress && a.to === vault && a.value === cfg.maxSupply)
  assert(issuedToVault)
  const transfers = logs(graduated, token, 'Transfer').filter(({ args: a }) =>
    a.from === vault && a.value === cfg.maxSupply - cfg.saleAmount)
  assert.equal(transfers.length, 1)
  const pool = transfers[0].args.to
  const [poolCode, vaultCode, first, digits, supply, poolBalance, vaultBalance] = await batch(endpoint, [
    ['eth_getCode', pool, tag], ['eth_getCode', vault, tag], call(pool, 'token0'), call(token, 'decimals'),
    call(token, 'totalSupply'), call(token, 'balanceOf', pool), call(token, 'balanceOf', vault),
  ])
  assert(poolCode !== '0x' && vaultCode !== '0x')
  assert.equal(decode('token0', first), token)
  const decimals = Number(decode('decimals', digits))
  assert.equal(decode('totalSupply', supply), cfg.maxSupply)
  assert.equal(decode('balanceOf', poolBalance), transfers[0].args.value)
  assert(decode('balanceOf', poolBalance) > 0n)
  assert.equal(decode('balanceOf', vaultBalance), 0n)
  const balances = [['pool', pool, poolBalance], ['vault', vault, vaultBalance]].map(([role, address, data]) => {
    const value = decode('balanceOf', data)
    return { role, address, raw: value.toString(), formatted: formatUnits(value, decimals) }
  })
  return {
    source: 'MORE public OpenFour fork on BSC testnet', attribution: 'https://www.hackquest.io/projects/MORE',
    chainId, registry, core, token, name, symbol, presetId: String(args.presetId),
    blockNumber, blockHash: snap.hash, timestamp: new Date(Number(snap.timestamp) * 1000).toISOString(),
    stateRoot: snap.stateRoot, decimals, totalSupply: String(cfg.maxSupply), balances,
    launch: {
      tx: launchTx, blockNumber: Number(birth.number), blockHash: birth.hash, logIndex: Number(log.logIndex),
      topics: log.topics, data: log.data,
    },
    graduationTx, matchingImplementations: { registry: registryImpl, core: coreImpl },
  }
}

try {
  const { values } = parseArgs({ options: { check: { type: 'boolean' } } })
  const [first, second] = await Promise.all(endpoints.map(capture))
  assert.deepEqual(first, second, 'RPC results disagree')
  const report = { ...first, endpoints }
  if (values.check) {
    const saved = JSON.parse(await readFile(new URL('../docs/real-launch.json', import.meta.url), 'utf8'))
    assert.deepEqual(report, saved, 'RPC evidence differs from snapshot')
    console.log('Two RPCs matched the saved launch, proxy implementations, pool balance and empty vault.')
  } else console.log(JSON.stringify(report, null, 2))
} catch (error) {
  console.error('OpenFour replay failed:', error.cause?.message ?? error.message, error.stack?.split('\n')[1] ?? '')
  process.exitCode = 1
}
