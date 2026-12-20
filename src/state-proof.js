// SPDX-License-Identifier: GPL-3.0-only
// Browser and Node both verify the proof nodes. No RPC access in this module.
import { verifyMerkleProof } from '@ethereumjs/mpt'
import { AbiCoder, decodeRlp, getAddress, getBytes, isHexString, keccak256 } from 'ethers'

const token = getAddress('0x54cFa364f251c062cd018216Ba26fa99b5868bEE')
const pool = getAddress('0x6aa99fde57a3d102bb047d24445dad504d38b526')
const vault = getAddress('0xcadb6af7945f1adf43e90e61a76306f15c9da801')
const proxyCode = '0x363d3d373d3d3d363d73ae27264a3ecd3d152a6fa01e0860fc12100687fe5af43d82803e903d91602b57fd5bf3'
const storageSlot = 1
const keyFor = address => keccak256(AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [address, storageSlot]))
const poolKey = keyFor(pool)
const vaultKey = keyFor(vault)
export const sampleRoot = '0x863fbef24d9625d65a65edc1ff7cbaa81e536983496f94ef3497fd3605ac7690'
const sampleBlock = {
  blockNumber: 149353790,
  blockHash: '0x3a9f958819d1837402c060b9b273a98e25b9b894785c51b0798e6999a1b2526e',
  blockTime: '2026-12-19T08:32:07.000Z',
}
function ensure(condition, message) {
  if (!condition) throw Error(message)
}

export async function leaf(root, key, proof) {
  ensure(isHexString(root, 32) && Array.isArray(proof) && proof.length > 0 && proof.length <= 65 &&
    proof.every(x => isHexString(x, true) && x.length <= 2048), 'Malformed state proof')
  const value = await verifyMerkleProof(getBytes(keccak256(key)), proof.map(node => getBytes(node)), {
    root: getBytes(root)
  })
  return value === null ? null : decodeRlp(value)
}

export async function provenBalance(root, key, proof) {
  const value = await leaf(root, key, proof)
  if (value === null) return '0' // A verified absence of this storage key.
  ensure(isHexString(value, true) && value.length > 2 && value.length <= 66, 'Invalid balance encoding')
  return BigInt(value).toString()
}

// The caller supplies a trusted root. Block metadata and provider labels are
// descriptive only. A state proof cannot authenticate its own block header.
export async function verifyBalance(sample, trustedStateRoot) {
  if (trustedStateRoot === sampleRoot) {
    ensure(Object.entries(sampleBlock).every(([k, v]) => sample[k] === v), 'Wrong sample block metadata')
  }
  ensure(sample.chainId === 97 && sample.stateRoot === trustedStateRoot &&
    sample.token === token && sample.pool === pool && sample.vault === vault &&
    sample.storageSlot === storageSlot && sample.poolKey === poolKey && sample.vaultKey === vaultKey &&
    sample.decimals === 18 && sample.proxyCodeHash === keccak256(proxyCode), 'Unexpected proof context')
  const account = await leaf(trustedStateRoot, token, sample.accountProof)
  ensure(Array.isArray(account) && account.length === 4 && account[3] === sample.proxyCodeHash,
    'Token account or bytecode mismatch')
  const poolBalance = await provenBalance(account[2], poolKey, sample.poolProof)
  const vaultBalance = await provenBalance(account[2], vaultKey, sample.vaultProof)
  ensure(poolBalance === sample.poolBalance && vaultBalance === sample.vaultBalance, 'Proven balance mismatch')
  return { poolBalance, vaultBalance }
}

export { token, pool, vault, poolKey, vaultKey, storageSlot, proxyCode, sampleBlock, ensure }

export async function checkCheckpoint(sample) {
  const amounts = await verifyBalance(sample, sampleRoot)
  const edited = { ...sample, poolBalance: String(BigInt(amounts.poolBalance) + 1n) }
  let blocked = false
  try { await verifyBalance(edited, sampleRoot) }
  catch (error) { blocked = error.message === 'Proven balance mismatch' }
  ensure(blocked, 'Invalid amount was not rejected')
  return { verified: true, blocked, sample }
}
