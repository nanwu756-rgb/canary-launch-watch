// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'node:fs'
import { createEVM } from '@ethereumjs/evm'
import { AbiCoder, Interface, concat, dataSlice, getAddress, getBytes, hexlify, keccak256 } from 'ethers'
import solc from 'solc'
import { validField } from '../src/policy.js'

let compiled
function compilePass() {
  if (compiled) return compiled
  const sources = { 'RoomPass.sol': { content: readFileSync(new URL('../contracts/RoomPass.sol', import.meta.url), 'utf8') } }
  // Only the pinned OpenZeppelin dependencies of this source. No remote imports.
  for (const path of ['token/ERC20/ERC20.sol', 'token/ERC20/IERC20.sol',
    'token/ERC20/extensions/IERC20Metadata.sol', 'interfaces/draft-IERC6093.sol', 'utils/Context.sol']) {
    const name = '@openzeppelin/contracts/' + path
    sources[name] = { content: readFileSync(new URL(import.meta.resolve(name)), 'utf8') }
  }
  const settings = {
    evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 },
    outputSelection: { 'RoomPass.sol': { RoomPass: ['abi', 'evm.bytecode.object'] } }
  }
  const result = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', sources, settings })))
  const errors = result.errors?.filter(d => d.severity === 'error')
  if (errors?.length) throw new Error(errors.map(d => d.formattedMessage).join('\n'))
  compiled = result.contracts['RoomPass.sol'].RoomPass
  return compiled
}

// A fresh, private in-memory EVM for each replay. No wallet, RPC, or signed transaction.
// Export this low-level helper so tests can exercise Solidity guards independently.
export async function runLocalConstructor(roomId, members) {
  const artifact = compilePass()
  const abi = new Interface(artifact.abi)
  const data = getBytes(concat(['0x' + artifact.evm.bytecode.object, abi.encodeDeploy([roomId, members])]))
  const evm = await createEVM()
  const { createdAddress: to, execResult } = await evm.runCall({ data, gasLimit: 3_000_000n })
  if (execResult.exceptionError) {
    const reason = execResult.returnValue.length >= 4 && abi.parseError(hexlify(execResult.returnValue))
    throw new Error('RoomPass constructor: ' + (reason?.name || execResult.exceptionError.error))
  }
  const runtime = await evm.stateManager.getCode(to)
  if (!runtime.length) throw new Error('Missing RoomPass runtime')
  return { evm, to, abi, codeHash: keccak256(runtime) }
}

// The address is only a label derived from a PUBLIC commitment. Positive balances
// attest to synthetic invitation allocation, never control of a real token or wallet.
export async function replayLedger(roomId, members) {
  if (typeof roomId !== 'string' || !/^0x[\da-fA-F]{64}$/.test(roomId)) throw new Error('Invalid room ID')
  if (!Array.isArray(members) || members.length < 3 || members.length > 8) throw new Error('Expected 3–8 members')
  // Match the board's canonical decimal-string sort. Copy before the first await.
  const roster = [...members]
  if (!roster.every((m, i) => validField(m) && (!i || roster[i - 1] < m))) {
    throw new Error('Invalid, duplicate or unordered commitment')
  }
  const { evm, to, abi, codeHash } = await runLocalConstructor(roomId, roster)
  async function read(method, args = []) {
    const data = getBytes(abi.encodeFunctionData(method, args))
    const { execResult } = await evm.runCall({ to, data, isStatic: true, skipNonceIncrement: true })
    if (execResult.exceptionError) throw new Error('RoomPass read failed: ' + method)
    return abi.decodeFunctionResult(method, execResult.returnValue)[0]
  }

  const coder = AbiCoder.defaultAbiCoder()
  const holders = roster.map(m => getAddress(dataSlice(keccak256(coder.encode(['bytes32', 'uint256'], [roomId, m])), 12)))
  const totalSupply = await read('totalSupply')
  const balances = []
  for (const holder of holders) {
    const balance = await read('balanceOf', [holder])
    if (balance !== 1n) throw new Error('Invalid RoomPass allocation')
    balances.push(Number(balance))
  }
  if (totalSupply !== BigInt(roster.length) || await read('decimals') !== 0n) throw new Error('Invalid RoomPass supply')
  return { codeHash, totalSupply: Number(totalSupply), balances, holders }
}
