// Off by default. This module verifies a supplied signature and has no signer or wallet connection.
import { randomBytes } from 'node:crypto'
import { getAddress, Interface, toQuantity, verifyMessage, ZeroAddress } from 'ethers'
import { isId, launch } from '../src/room-policy.js'
import { requireThat, validField } from '../src/policy.js'

const abi = new Interface(['function balanceOf(address) view returns(uint256)'])
const endpoints=['https://bsc-testnet.publicnode.com','https://bnb-testnet.api.onfinality.io/public']
export const addressOf = address => {
  const a=getAddress(address)
  requireThat(a!==ZeroAddress,'Zero address')
  return a
}
export function challenge(origin, roomId, commitment, from, now = Date.now()) {
  const url=new URL(origin)
  requireThat(isId(roomId) && validField(commitment) && url.origin===origin,'Invalid enrollment context')
  const address=addressOf(from)
  const nonce=randomBytes(18).toString('hex')
  const expires=now+300000
  const message=[
    url.host+' wants you to sign in with your Ethereum account:',address,'',
    'Enroll one Canary test credential. No transfer or token approval.','',
    'URI: '+origin+'/room.html','Version: 1','Chain ID: 97','Nonce: '+nonce,
    'Issued At: '+new Date(now).toISOString(),'Expiration Time: '+new Date(expires).toISOString(),
    'Resources:','- urn:canary:room:'+roomId,'- urn:canary:commitment:'+commitment,
    '- urn:canary:token:'+launch.token,'- urn:canary:block:'+launch.blockHash
  ].join('\n')
  return { nonce, message, expires, address, commitment, roomId }
}
export function authenticate(ticket, signature, now = Date.now()) {
  requireThat(ticket && now >= ticket.expires-300000 && now < ticket.expires,'Expired sign-in challenge')
  requireThat(verifyMessage(ticket.message,signature)===ticket.address,'Wrong signer')
}
async function rpc(url,method,params) {
  const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  requireThat(r.ok,'RPC unavailable')
  const reply=await r.json()
  requireThat(reply.id===1 && !reply.error && reply.result!=null,'Historical read unavailable')
  return reply.result
}
// Require agreement on both the block and the call. Fail closed on pruned state.
export async function readEligibility(from, read=rpc) {
  const account=addressOf(from)
  const tag=toQuantity(launch.block)
  const amounts=await Promise.all(endpoints.map(async endpoint=>{
    const call=(method,params=[])=>read(endpoint,method,params)
    requireThat(Number(await call('eth_chainId'))===97,'Wrong network')
    const snap=await call('eth_getBlockByNumber',[tag,false])
    requireThat(snap.hash===launch.blockHash && Number(snap.number)===launch.block,'Block mismatch')
    const code=await call('eth_getCode',[account,tag])
    requireThat(code==='0x','Only EOA enrollment is supported')
    const data=abi.encodeFunctionData('balanceOf',[account])
    const result=await call('eth_call',[{to:launch.token,data},tag])
    return abi.decodeFunctionResult('balanceOf',result)[0]
  }))
  requireThat(amounts[0]===amounts[1] && amounts[0]>0n,'No agreed positive balance')
  return amounts[0]
}
