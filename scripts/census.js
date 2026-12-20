// Aggregate-only census. Never log or save transfer participants or raw provider responses.
import { Interface, ZeroAddress, getAddress, isHexString, toQuantity } from 'ethers'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const rpcURL = 'https://bsc-testnet.publicnode.com'
const token = '0x54cFa364f251c062cd018216Ba26fa99b5868bEE'
const fromBlock = 145080101
const toBlock = 145080118
const tag = toQuantity(toBlock)
const abi = new Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
])
let stage = 'read pinned testnet block numbers'
function ensure(ok) { if (!ok) throw new Error('inconsistent census') }

async function rpc(method, ...params) {
  await delay(400)
  const response = await fetch(rpcURL, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(18000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
  })
  ensure(response.ok)
  const payload = await response.json()
  ensure(payload.id === 1 && payload.result != null && !payload.error)
  return payload.result
}

async function read(name, ...args) {
  const data = abi.encodeFunctionData(name, args)
  const result = await rpc('eth_call', { to: token, data }, tag)
  return abi.decodeFunctionResult(name, result)[0]
}

async function census() {
  const pinned = JSON.parse(await readFile(new URL('../docs/real-launch.json', import.meta.url), 'utf8'))
  ensure(pinned.token === token && pinned.launch.blockNumber === fromBlock && pinned.blockNumber === toBlock)
  stage = 'check chain and block hashes'
  ensure(Number(await rpc('eth_chainId')) === 97)
  for (const block of [pinned.launch, pinned]) {
    const actual = await rpc('eth_getBlockByNumber', toQuantity(block.blockNumber), false)
    ensure(actual.hash === block.blockHash && Number(actual.number) === block.blockNumber)
  }
  stage = 'read Transfer events'
  const logs = await rpc('eth_getLogs', {
    address: token, topics: [abi.getEvent('Transfer').topicHash], fromBlock: toQuantity(fromBlock), toBlock: tag,
  })
  ensure(Array.isArray(logs) && logs.length > 0 && logs.length <= 64)
  const expected = new Map()
  const seen = new Set()
  let transferred = 0n
  function account(address, delta) {
    if (address === ZeroAddress) return
    expected.set(address, (expected.get(address) ?? 0n) + delta)
  }
  for (const log of logs) {
    ensure(!log.removed && getAddress(log.address) === token)
    const height = Number(log.blockNumber)
    ensure(height >= fromBlock && height <= toBlock)
    const key = height + '/' + Number(log.logIndex)
    ensure(!seen.has(key))
    seen.add(key)
    const { from, to, value } = abi.decodeEventLog('Transfer', log.data, log.topics)
    account(from, -value)
    account(to, value)
    if (from === ZeroAddress) transferred += value
    if (to === ZeroAddress) transferred -= value
  }
  stage = 'reconcile net issuance and total supply'
  const supply = await read('totalSupply')
  ensure(supply > 0n && supply === transferred && String(supply) === pinned.totalSupply)
  ensure(expected.size > 0 && expected.size <= 12)
  let checkedSupply = 0n
  let positiveNoCode = 0
  let positiveWithCode = 0
  let zeroBalance = 0
  stage = 'check balanceOf and code at the snapshot'
  for (const [address, net] of expected) {
    const amount = await read('balanceOf', address)
    const code = await rpc('eth_getCode', address, tag)
    ensure(amount === net && isHexString(code, true))
    checkedSupply += amount
    if (amount === 0n) zeroBalance++
    else if (code === '0x') positiveNoCode++
    else positiveWithCode++
  }
  ensure(checkedSupply === supply)
  return {
    chainId: 97, fromBlock, toBlock, transferLogs: logs.length, candidateAddresses: expected.size,
    positiveNoCode, positiveWithCode, zeroBalance, supplyReconciled: true, threshold: 3,
    reachesThreeNoCodeAddresses: positiveNoCode >= 3,
  }
}

try {
  console.log(JSON.stringify(await census(), null, 2))
} catch {
  // Provider errors can include addresses, calldata and full logs. Suppress them.
  console.error('Census failed at step "' + stage + '". No counts accepted.')
  process.exitCode = 1
}
