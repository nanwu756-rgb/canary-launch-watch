// Scope: eight third-party OpenFour launches around the MORE example.
// Only aggregate counts leave this process as output. No holder lists are saved.
import { Interface, ZeroAddress, getAddress, toQuantity } from 'ethers'
import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { TOKEN_CREATED_TOPIC } from '../src/launch.js'

const rpc = 'https://bsc-testnet.publicnode.com'
const core = '0xB969FcaE60ff652Dd59A014a89B16053D619e4ba'
const launches = [145075102, 145085100]
const transfers = [145079421, 145089420]
const blockNumber = 149356018
const tag = toQuantity(blockNumber)
const abi = new Interface([
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
])
let stage = 'query chain'
function ensure(ok) { if (!ok) throw new Error('Inconsistent result') }

async function request(queries) {
  const batch = queries.map(([method, ...params], i) => ({ jsonrpc: '2.0', id: i + 1, method, params }))
  const res = await fetch(rpc, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(16000),
    body: JSON.stringify(batch.length === 1 ? batch[0] : batch),
  })
  ensure(res.ok)
  const body = await res.json()
  const replies = Array.isArray(body) ? body : [body]
  return batch.map(({ id }) => {
    const reply = replies.find(r => r.id === id)
    ensure(reply?.result != null && !reply.error)
    return reply.result
  })
}

async function events(address, topic, [start, end]) {
  const [logs] = await request([['eth_getLogs', {
    address, topics: [topic], fromBlock: toQuantity(start), toBlock: toQuantity(end),
  }]])
  ensure(Array.isArray(logs) && logs.length > 0 && logs.length <= 80)
  const ids = new Set()
  for (const l of logs) {
    ensure(!l.removed && l.topics[0] === topic && Number(l.blockNumber) >= start && Number(l.blockNumber) <= end)
    ensure([address].flat().includes(getAddress(l.address)))
    const id = l.blockHash + '/' + l.logIndex
    ensure(!ids.has(id))
    ids.add(id)
  }
  return logs
}

async function run() {
  const [chain, header] = await request([['eth_chainId'], ['eth_getBlockByNumber', tag, false]])
  ensure(Number(chain) === 97 && Number(header.number) === blockNumber)
  stage = 'check OpenFour TokenCreated logs'
  const births = await events(core, TOKEN_CREATED_TOPIC, launches)
  const tokens = births.map(l => {
    ensure(l.topics.length === 4 && Number(l.blockNumber) >= transfers[0])
    return getAddress('0x' + l.topics[3].slice(-40))
  })
  ensure(tokens.length === 8 && new Set(tokens).size === 8)
  stage = 'derive candidates from early transfers'
  const logs = await events(tokens, abi.getEvent('Transfer').topicHash, transfers)
  const calls = []
  const groups = []
  for (const token of tokens) {
    const net = new Map()
    for (const log of logs.filter(l => getAddress(l.address) === token)) {
      const { from, to, value } = abi.decodeEventLog('Transfer', log.data, log.topics)
      for (const [a, amount] of [[from, -value], [to, value]]) {
        if (a !== ZeroAddress) net.set(a, (net.get(a) ?? 0n) + amount)
      }
    }
    const candidates = [...net.keys()].filter(a => net.get(a) > 0n)
    ensure(candidates.length > 0 && candidates.length <= 2)
    groups.push({ offset: calls.length, count: candidates.length })
    const call = (name, ...args) => ['eth_call', { to: token, data: abi.encodeFunctionData(name, args) }, tag]
    calls.push(call('totalSupply'), ...candidates.map(a => call('balanceOf', a)))
  }
  // A transfer window only proposes candidate addresses. Prove the upper bound
  // separately by covering the full supply with those addresses at one height.
  stage = 'reconcile fixed-block balances and supply'
  const values = []
  for (let i = 0; i < calls.length; i += 8) {
    values.push(...(await request(calls.slice(i, i + 8))).map(BigInt))
  }
  let coveredByTwoOrFewer = 0
  for (const { offset, count } of groups) {
    const sum = values.slice(offset + 1, offset + 1 + count).reduce((a, b) => a + b, 0n)
    ensure(sum > 0n && sum === values[offset])
    coveredByTwoOrFewer++
  }
  return {
    source: 'MORE OpenFour testnet fork', attribution: 'https://www.hackquest.io/projects/MORE',
    endpoint: rpc, chainId: 97, launchRange: launches, transferRange: transfers,
    blockNumber, blockHash: header.hash, timestamp: new Date(Number(header.timestamp) * 1000).toISOString(),
    tokens: tokens.length, coveredByTwoOrFewer,
    scope: 'Sample only. Contract accounts included. Assumes ordinary ERC-20 supply accounting. No ownership verified.',
  }
}

try {
  const report = await run()
  if (process.argv.includes('--check')) {
    stage = 'compare saved aggregate'
    const saved = JSON.parse(await readFile(new URL('../docs/cohort-check.json', import.meta.url), 'utf8'))
    ensure(isDeepStrictEqual(report, saved))
    console.log('Eight sampled OpenFour token supplies are each covered by at most two addresses. Aggregate matched.')
  } else console.log(JSON.stringify(report, null, 2))
} catch {
  console.error('Cohort check failed at step "' + stage + '". No counts accepted.')
  process.exitCode = 1
}
