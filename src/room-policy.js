import { AbiCoder, getAddress, keccak256 } from 'ethers'
import { Group } from '@semaphore-protocol/core/group'
import census from '../docs/census.json' with { type: 'json' }
import sample from '../docs/real-launch.json' with { type: 'json' }
import { digest, exactFields, validField, requireThat, DEPTH, HOSTS, THRESHOLD } from './policy.js'
import { watchPolicy, LIVE_WATCH, LOCAL_WATCH } from './watch.js'
import { check } from './audit.js'

export { sample as reference }
export const ROOM = 'canary/room/v2'
export const LOCAL = 'invited-local-evm'
export const CHAIN = 'bsc97-eoa'
export const STATEMENT = 'I saw this example claim domain in the Canary exercise.'
export const launch = Object.freeze({
  chainId: sample.chainId, core: sample.core, token: sample.token, presetId: sample.presetId,
  transaction: sample.launch.tx, block: sample.blockNumber, blockHash: sample.blockHash,
  evidence: digest(sample), stateBlock: 149353790,
  stateRoot: '0x863fbef24d9625d65a65edc1ff7cbaa81e536983496f94ef3497fd3605ac7690'
})
// Public upper bound only. Even a successful preflight would not identify owners.
export function preflight(seats=5) {
  const reconciled=census.chainId===launch.chainId && census.toBlock===launch.block &&
    census.fromBlock===sample.launch.blockNumber && census.supplyReconciled===true &&
    census.positiveWithCode+census.positiveNoCode+census.zeroBalance===census.candidateAddresses
  const available=reconciled ? census.positiveNoCode : 0
  const minimum=Math.max(THRESHOLD+2,seats)
  return {available,minimum,reconciled,ready:reconciled && available>=minimum && seats>=THRESHOLD+2}
}
export const isId = x => typeof x === 'string' && /^0x[a-f0-9]{64}$/.test(x)
const abi = AbiCoder.defaultAbiCoder()
export function holder(roomId, member) {
  const encoded = abi.encode(['bytes32','uint256'],[roomId, BigInt(member)])
  return getAddress('0x' + keccak256(encoded).slice(-40))
}

export function roomPolicy(meta) {
  exactFields(meta, ['format','roomId','asset','mode','members','ledger'])
  const { roomId, asset, mode, members, ledger } = meta
  requireThat(meta.format === ROOM && isId(roomId), 'Unknown room format')
  requireThat(digest(asset) === digest(launch), 'Different OpenFour reference')
  if(mode===LIVE_WATCH || mode===LOCAL_WATCH) return watchPolicy(meta)
  requireThat(Array.isArray(members) && members.length >= 3 && members.length <= 8 &&
    members.every((m,i)=>validField(m) && (!i || members[i-1]<m)), 'Invalid room roster')
  requireThat(mode === LOCAL || mode === CHAIN, 'Unknown enrollment mode')
  if (mode === LOCAL) {
    exactFields(ledger, ['codeHash','totalSupply','holders','balances'])
    requireThat(ledger.codeHash === '0xe28f9788dbc1b75b3c0e02c28f5a93ce8a5a302b4289ab9fc7bf904ae737f21e' && ledger.totalSupply === members.length &&
      Array.isArray(ledger.balances) && Array.isArray(ledger.holders) &&
      ledger.balances.length === members.length && ledger.holders.length === members.length &&
      members.every((m,i)=>ledger.balances[i] === 1 && holder(roomId,m) === ledger.holders[i]),
      'Invalid local pass allocation')
  } else requireThat(ledger === null && preflight(members.length).ready, 'Ineligible holder snapshot')
  const group = new Group(members)
  const root = String(group.root)
  const pin = digest([ROOM, roomId, launch, mode, root, members, ledger, HOSTS, THRESHOLD, STATEMENT, DEPTH])
  return { root, pin, group, statement: STATEMENT }
}

export function head(pin, records) {
  return records.reduce((h, r, i)=>digest([ROOM, 'entry', h, i+1, r]), digest([ROOM,'start',pin]))
}

export function checkReceipt(board, anchor) {
  exactFields(anchor,['pin','size','head'])
  requireThat(anchor.pin === board.pin && Number.isSafeInteger(anchor.size) && anchor.size >= 0 &&
    anchor.size <= board.records.length && head(anchor.pin,board.records.slice(0,anchor.size)) === anchor.head,
    'History conflict with saved receipt')
}

export async function auditRoom(board, anchor, verify) {
  exactFields(board,['meta','pin','records','head'])
  const p = roomPolicy(board.meta)
  requireThat(p.pin === board.pin, 'Room pin mismatch')
  requireThat(Array.isArray(board.records) && board.records.length <= board.meta.members.length * HOSTS.length, 'Invalid room size')
  requireThat(head(p.pin,board.records) === board.head,'Log head mismatch')
  if (anchor) checkReceipt(board,anchor)
  const used=new Set()
  const counts=Object.fromEntries(HOSTS.map(h=>[h,0]))
  for (const record of board.records) {
    await check(p, record, used, verify)
    counts[record.host]++
  }
  return { verified: used.size, counts, review: HOSTS.filter(h=>counts[h]>=THRESHOLD),
    anchor:{ pin:p.pin, size:used.size, head:board.head } }
}
