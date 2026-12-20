// SPDX-License-Identifier: GPL-3.0-only
// Pinned, read-only deployment receipt. Never print raw RPC data or errors.
import { isDeepStrictEqual } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import { Interface, ZeroAddress, ZeroHash, formatEther, getAddress, getCreateAddress, isHexString, toQuantity } from 'ethers'

const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet.publicnode.com']
const tx = '0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4'
const contract = getAddress('0x407d1b672CFC7ca559E23E67608EeF779e59045d')
const blockNumber = 149367427
const tag = toQuantity(blockNumber)
const abi = new Interface(['event Transfer(address indexed from,address indexed to,uint256 value)'])
const transfer = abi.getEvent('Transfer')
function check(ok) { if (!ok) throw new Error('verification failed') }

async function rpc(endpoint, method, ...params) {
  for (let i = 0; i < 2; i++) {
    const response = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(18000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    if (response.status === 429 && !i) {
      await wait(5000)
      continue
    }
    check(response.ok)
    const reply = await response.json()
    check(reply?.id === 1 && !reply.error && reply.result != null)
    return reply.result
  }
}

async function inspect(endpoint) {
  let stage = 'chain'
  try {
    const read = (method, ...params) => rpc(endpoint, method, ...params)
    const chainId = Number(await read('eth_chainId'))
    check(chainId === 97)
    stage = 'finality'
    const finalized = await read('eth_getBlockByNumber', 'finalized', false)
    check(Number(finalized.number) >= blockNumber && isHexString(finalized.hash, 32))
    stage = 'block'
    const block = await read('eth_getBlockByNumber', tag, false)
    check(block.number === tag && isHexString(block.hash, 32) && block.hash !== ZeroHash)
    check(finalized.number !== tag || finalized.hash === block.hash)
    const timestamp = new Date(Number(block.timestamp) * 1000).toISOString()
    stage = 'deployment receipt'
    const receipt = await read('eth_getTransactionReceipt', tx)
    check(receipt.transactionHash === tx && receipt.status === '0x1' && receipt.to === null)
    check(getAddress(receipt.contractAddress) === contract)
    check(receipt.blockHash === block.hash && receipt.blockNumber === tag)
    check(block.transactions[Number(receipt.transactionIndex)] === tx)
    stage = 'creation transaction'
    const creation = await read('eth_getTransactionByHash', tx)
    check(creation.hash === tx && creation.to === null && Number(creation.chainId) === chainId)
    check(creation.blockNumber === tag && creation.blockHash === block.hash &&
      creation.transactionIndex === receipt.transactionIndex && creation.value === '0x0')
    check(getAddress(receipt.from) === getAddress(creation.from) && getAddress(creation.from) !== ZeroAddress)
    check(getCreateAddress({ from: creation.from, nonce: creation.nonce }) === contract)

    stage = 'gas accounting'
    const gasUsed = BigInt(receipt.gasUsed)
    const price = BigInt(receipt.effectiveGasPrice)
    check(gasUsed > 0n && gasUsed <= BigInt(creation.gas) && price >= 0n)
    if (creation.gasPrice != null) check(BigInt(creation.gasPrice) === price)
    if (creation.maxFeePerGas != null) check(price <= BigInt(creation.maxFeePerGas))
    const fee = gasUsed * price

    stage = 'five seat mints'
    const logs = receipt.logs.filter(l => getAddress(l.address) === contract && l.topics[0] === transfer.topicHash)
    check(logs.length === 5)
    const mints = logs.map((log, i) => {
      check(!log.removed && log.blockHash === block.hash && log.blockNumber === tag &&
        log.transactionHash === tx && log.transactionIndex === receipt.transactionIndex)
      check(i === 0 || Number(log.logIndex) > Number(logs[i - 1].logIndex))
      const event = abi.decodeEventLog(transfer, log.data, log.topics)
      // The verifier is the first child; the five seats follow in constructor order.
      const seat = getCreateAddress({ from: contract, nonce: i + 2 })
      check(event.from === ZeroAddress && event.to === seat && event.value === 1n)
      check(isDeepStrictEqual(abi.encodeEventLog(transfer, event), { data: log.data, topics: log.topics }))
      return { logIndex: Number(log.logIndex), seat, units: 1 }
    })
    return {
      chainId, tx, blockNumber, blockHash: block.hash, timestamp, contract, status: 'success',
      valueWei: '0', gasUsed: Number(gasUsed), effectiveGasPriceWei: price.toString(),
      feeWei: fee.toString(), feeTBNB: formatEther(fee), mints,
    }
  } catch {
    // Only report a provider and fixed diagnostic label. RPC errors may echo calldata.
    console.error('WATCH verification failed at ' + stage + ' on ' + endpoint)
    throw new Error('verification failed')
  }
}

try {
  const [a, b] = await Promise.all(endpoints.map(inspect))
  if (!isDeepStrictEqual(a, b)) throw new Error('inconsistent receipt')
  console.log(JSON.stringify({ ...a, endpoints }, null, 2))
} catch {
  console.error('No matching WATCH deployment evidence. No report produced.')
  process.exitCode = 1
}
