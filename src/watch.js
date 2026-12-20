import { AbiCoder, getAddress, getCreateAddress, keccak256, ZeroHash, ZeroAddress } from 'ethers'
import { Group } from '@semaphore-protocol/core/group'
import { verifyProof } from '@semaphore-protocol/core/proof'
import launch from '../docs/real-launch.json' with { type: 'json' }
const isId=x=>typeof x==='string' && /^0x[a-f0-9]{64}$/.test(x)
import { HOSTS, DEPTH, THRESHOLD, exactFields, requireThat, validField, digest } from './policy.js'

export const LOCAL_WATCH='watch-local-v1', LIVE_WATCH='watch-bsc97-v1'
const coder=AbiCoder.defaultAbiCoder()
const hash=(types,values)=>BigInt(keccak256(coder.encode(types,values))).toString()
export function registration(round,member){
  requireThat(isId(round) && round!==ZeroHash && validField(member),'Invalid round or member')
  const scope=hash(['string','uint256','address','address','bytes32'],
    ['Canary WATCH v1',97,launch.core,launch.token,round])
  return {scope,message:hash(['string','uint256','uint256'],['Enroll WATCH',scope,member])}
}
export async function validateEntries(batch) {
  exactFields(batch,['round','entries'])
  const {round,entries}=batch
  requireThat(Array.isArray(entries)&&entries.length>=5&&entries.length<=8,'Need five to eight seats')
  let prior=0n
  for (const e of entries) {
    exactFields(e,['member','nullifier','points'])
    const {member,nullifier,points}=e
    const inputs=registration(round,member)
    requireThat(BigInt(member)>prior && validField(nullifier),'Duplicate or unordered seats')
    requireThat(Array.isArray(points)&&points.length===8&&points.every(x=>typeof x==='string'&&/^[0-9]{1,77}$/.test(x)),'Bad points')
    requireThat(await verifyProof({merkleTreeDepth:DEPTH,merkleTreeRoot:member,...inputs,nullifier,points}),'Bad enrollment proof')
    prior=BigInt(member)
  }
}
export function watchPolicy(meta){
  exactFields(meta,['format','roomId','asset','mode','members','ledger'])
  const {mode,ledger,members}=meta
  requireThat(Array.isArray(members)&&members.length>=5&&members.length<=8&&members.every(
    (x,i)=>validField(x)&&(!i||BigInt(x)>BigInt(members[i-1]))),'Invalid WATCH members')
  requireThat(mode===LOCAL_WATCH||mode===LIVE_WATCH,'Invalid WATCH mode')
  exactFields(ledger,['token','verifier','holders','balances','totalSupply','round','creationHash','runtimeHash','tx','height','blockHash'])
  const {token,verifier,holders,balances,totalSupply,round,creationHash,runtimeHash,tx,height,blockHash}=ledger
  requireThat(getAddress(token)===token && token!==ZeroAddress && verifier===getCreateAddress({from:token,nonce:1})&&
    isId(round)&&round!==ZeroHash&&isId(creationHash)&&creationHash!==ZeroHash&&
    runtimeHash==='0xf24533db4a45acb0c25bf8353e940a986d6e66cb9c28d63711114219e390eb49'&&meta.roomId===round&&
    Array.isArray(holders)&&Array.isArray(balances)&&holders.length===members.length&&balances.length===members.length&&
    totalSupply===members.length&&members.every((_,i)=>balances[i]===1&&holders[i]===getCreateAddress({from:token,nonce:i+2})),
    'Invalid WATCH allocation')
  requireThat(mode===LIVE_WATCH?isId(tx)&&tx!==ZeroHash&&isId(blockHash)&&blockHash!==ZeroHash&&Number.isSafeInteger(height)&&height>0:
    tx===null&&height===null&&blockHash===null,'Invalid WATCH checkpoint')
  const group=new Group(members)
  const statement='I saw this example claim domain in the Canary WATCH pilot.'
  return {pin:digest(['canary/watch/v1',meta,HOSTS,THRESHOLD,statement,DEPTH]),statement,group,root:String(group.root)}
}
