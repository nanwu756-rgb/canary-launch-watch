// SPDX-License-Identifier: GPL-3.0-only
// No signer, wallet, participant list input, network writes or transaction submission.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createCustomCommon, Mainnet } from '@ethereumjs/common'
import { createEVM } from '@ethereumjs/evm'
import { Interface, ZeroAddress, concat, dataSlice, getAddress, getBytes, hexlify, id, isHexString, keccak256 } from 'ethers'
import solc from 'solc'

const referenceToken = '0x54cFa364f251c062cd018216Ba26fa99b5868bEE'
const example = Object.freeze(Array.from({ length: 5 }, (_, n) =>
  getAddress(dataSlice(id('Canary/PILOT/synthetic-label/' + n), 12))))

function ensure(condition, message) {
  if (!condition) throw new Error(message)
}

let compiled
export function compilePilot() {
  if (compiled) return structuredClone(compiled)
  const file = 'contracts/CanaryPilot.sol'
  const sources = { [file]: { content: readFileSync(new URL('../' + file, import.meta.url), 'utf8') } }
  for (const relative of ['token/ERC20/ERC20.sol', 'token/ERC20/IERC20.sol',
    'token/ERC20/extensions/IERC20Metadata.sol', 'interfaces/draft-IERC6093.sol', 'utils/Context.sol']) {
    const name = '@openzeppelin/contracts/' + relative
    sources[name] = { content: readFileSync(new URL(import.meta.resolve(name)), 'utf8') }
  }
  const settings = {
    evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 },
    outputSelection: { [file]: { CanaryPilot: ['abi', 'evm.bytecode.object',
      'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences'] } }
  }
  const result = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', settings, sources })))
  const errors = result.errors?.filter(d => d.severity === 'error')
  if (errors?.length) throw new Error(errors.map(d => d.formattedMessage).join('\n'))
  const { abi, evm } = result.contracts[file].CanaryPilot
  ensure(!Object.keys(evm.deployedBytecode.immutableReferences).length, 'Runtime contains immutable placeholders')
  compiled = { abi, bytecode: '0x' + evm.bytecode.object, runtime: '0x' + evm.deployedBytecode.object }
  return structuredClone(compiled)
}

// Local encoding only. There is deliberately no network path for this argument.
export function pilotData(addresses) {
  ensure(Array.isArray(addresses) && addresses.length >= 5 && addresses.length <= 8, 'Expected 5–8 addresses')
  const roster = Array.from(addresses, address => {
    ensure(isHexString(address, 20) && address !== ZeroAddress, 'Invalid participant address')
    return getAddress(address)
  })
  ensure(new Set(roster).size === roster.length, 'Duplicate participant')
  const { abi, bytecode } = compilePilot()
  return concat([bytecode, new Interface(abi).encodeDeploy([roster])])
}

export async function rehearsePilot() {
  const artifact = compilePilot()
  const abi = new Interface(artifact.abi)
  const common = createCustomCommon({ chainId: 97 }, Mainnet, { hardfork: 'cancun' })
  const vm = await createEVM({ common })
  const data = getBytes(pilotData(example))
  const { createdAddress: to, execResult } = await vm.runCall({ data, gasLimit: 3_000_000n })
  ensure(!execResult.exceptionError && to, 'In-memory construction failed')
  ensure(hexlify(await vm.stateManager.getCode(to)) === artifact.runtime, 'Local runtime mismatch')
  async function read(method, ...args) {
    const input = getBytes(abi.encodeFunctionData(method, args))
    const result = await vm.runCall({ to, data: input, isStatic: true, skipNonceIncrement: true })
    ensure(!result.execResult.exceptionError, 'Read failed for ' + method)
    return abi.decodeFunctionResult(method, result.execResult.returnValue)[0]
  }
  const balances = []
  for (const address of example) balances.push(Number(await read('balanceOf', address)))
  const totalSupply = Number(await read('totalSupply'))
  ensure(totalSupply === example.length && balances.every(x => x === 1), 'Allocation mismatch')
  ensure(await read('referenceToken') === referenceToken && await read('decimals') === 0n, 'Metadata mismatch')
  return { mode: 'Local Cancun EVM, synthetic labels only', chainId: 97, referenceToken,
    runtimeHash: keccak256(artifact.runtime), creationDataHash: keccak256(data), totalSupply, balances }
}

// Closed, read-only simulation. Even the optional --rpc path always uses example.
async function simulatePublic() {
  const endpoint = 'https://bsc-testnet-dataseed.bnbchain.org'
  async function read(method, params = []) {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error',
      signal: AbortSignal.timeout(15000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
    })
    ensure(response.ok, 'RPC HTTP ' + response.status)
    const reply = await response.json()
    ensure(reply.id === 1 && !reply.error && reply.result != null, method + ' unavailable')
    return reply.result
  }
  ensure(await read('eth_chainId') === '0x61', 'Expected BSC testnet')
  const block = await read('eth_getBlockByNumber', ['finalized', false])
  ensure(/^0x[1-9a-f][0-9a-f]{0,12}$/.test(block.number) && isHexString(block.hash, 32), 'Invalid block')
  const params = [{ data: pilotData(example) }, block.number]
  const runtime = await read('eth_call', params)
  ensure(runtime === compilePilot().runtime, 'RPC returned a different runtime')
  const estimate = BigInt(await read('eth_estimateGas', params))
  ensure(estimate > 0n, 'Empty gas estimate')
  return { endpoint, blockNumber: Number(block.number), blockHash: block.hash,
    runtimeHash: keccak256(runtime), estimatedCreationGas: estimate.toString() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    ensure(!args.length || (args.length === 1 && args[0] === '--rpc'), 'Usage: node scripts/pilot-token.js [--rpc]')
    const result = await rehearsePilot()
    if (args.length) result.rpcSimulation = await simulatePublic()
    console.log(JSON.stringify(result, null, 2))
  } catch (error) {
    console.error('Pilot rehearsal failed:', error.cause?.message || error.message)
    process.exitCode = 1
  }
}
