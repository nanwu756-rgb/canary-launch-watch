// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'node:fs'
import { createEVM } from '@ethereumjs/evm'
import { Interface, getBytes, keccak256, toBeHex } from 'ethers'
import solc from 'solc'

// Read a fixed set of sources from the installed package, never from a receipt.
function compileVerifier() {
  const sources = {}
  for (const name of ['SemaphoreVerifier.sol', 'SemaphoreVerifierKeyPts.sol', 'Constants.sol']) {
    const path = import.meta.resolve('@semaphore-protocol/contracts/base/' + name)
    sources[name] = { content: readFileSync(new URL(path), 'utf8') }
  }
  const input = {
    language: 'Solidity',
    sources,
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { 'SemaphoreVerifier.sol': { SemaphoreVerifier: ['abi', 'evm.bytecode.object'] } }
    }
  }
  const result = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = result.errors?.filter(d => d.severity === 'error')
  if (errors?.length) throw new Error(errors.map(d => d.formattedMessage).join('\n'))
  return result.contracts['SemaphoreVerifier.sol'].SemaphoreVerifier
}

function isUint(value) {
  return typeof value === 'string' && /^(0|[1-9][0-9]{0,77})$/.test(value) && BigInt(value) < (1n << 256n)
}

// Matches Semaphore.sol::_hash(uint256). The SDK already packs the proof points
// in Solidity order, including the two inner arrays of B.
function hashSignal(value) {
  return BigInt(keccak256(toBeHex(value, 32))) >> 8n
}

/** Compiles once. The returned stateless verifier checks a depth-5 SDK proof only. */
export async function makeEvmVerifier() {
  const contract = compileVerifier()
  const abi = new Interface(contract.abi)
  const init = await createEVM()
  // Run the constructor (including its key-table check) to obtain runtime code.
  const setup = await init.runCode({ code: getBytes('0x' + contract.evm.bytecode.object) })
  if (setup.exceptionError || !setup.returnValue.length) {
    throw new Error('SemaphoreVerifier initialization failed', { cause: setup.exceptionError })
  }
  const code = setup.returnValue
  return async function verify(proof) {
    if (proof?.merkleTreeDepth !== 5) return false
    const { points: p, merkleTreeRoot, nullifier, message, scope } = proof
    if (!Array.isArray(p) || p.length !== 8) return false
    if (![merkleTreeRoot, nullifier, message, scope, ...p].every(isUint)) return false
    const data = getBytes(abi.encodeFunctionData('verifyProof', [
      p.slice(0, 2), [p.slice(2, 4), p.slice(4, 6)], p.slice(6, 8),
      [merkleTreeRoot, nullifier, hashSignal(message), hashSignal(scope)],
      proof.merkleTreeDepth
    ]))
    // A new, empty VM also isolates concurrent verification calls.
    const vm = await createEVM()
    const result = await vm.runCode({ code, data, isStatic: true, gasLimit: 1_000_000n })
    if (result.exceptionError || result.returnValue.length !== 32) return false
    return abi.decodeFunctionResult('verifyProof', result.returnValue)[0] === true
  }
}
