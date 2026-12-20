// SPDX-License-Identifier: GPL-3.0-only
import { keccak256, concat, toBeHex, zeroPadValue } from 'ethers'
import { leaf, provenBalance, ensure } from './state-proof.js'
import { LIVE_WATCH, watchPolicy } from './watch.js'

const seatHash='0x5658a5831de8ee23ffb199f64750d72771037a4bb571e866c3c3df3ac9ed91d4'
const verifierHash='0x984858c2f2dae124d9df068aee9e7c5e444d3cc22fb5e5ea906ceb25354161f5'
const word=x=>toBeHex(x,32)

// Slots are from solc 0.8.30 storageLayout for this exact build.
// Read the allocation AND each credential controller against the same root.
export function layout(meta) {
  watchPolicy(meta)
  ensure(meta.mode===LIVE_WATCH,'Expected a deployed pilot')
  const {token,holders,balances,round,verifier,totalSupply,runtimeHash}=meta.ledger
  const start=BigInt(keccak256(word(6)))
  const slots=[[word(2),totalSupply],[word(5),round],[word(6),holders.length],[word(7),verifier]]
  for(const [i,holder] of holders.entries()){
    slots.push([word(start+BigInt(i)),holder],
      [keccak256(concat([zeroPadValue(holder,32),word(0)])),balances[i]])
  }
  return [{address:token,hash:runtimeHash,slots},
    ...holders.map((address,i)=>({address,hash:seatHash,slots:[[word(0),meta.members[i]],[word(1),verifier]]})),
    {address:verifier,hash:verifierHash,slots:[]}]
}

// The checkpoint and policy pin must be supplied independently of the proof.
export async function verifyStorage(meta,evidence,anchor){
  const accounts=layout(meta)
  ensure(anchor.pin===watchPolicy(meta).pin&&anchor.chainId===97&&anchor.height>=meta.ledger.height&&
    evidence.height===anchor.height&&evidence.blockHash===anchor.blockHash&&evidence.stateRoot===anchor.stateRoot&&
    evidence.chainId===97&&accounts.length===evidence.accounts.length,'Untrusted WATCH checkpoint')
  let slots=0
  for(const [i,{address,hash,slots:fields}] of accounts.entries()){
    const item=evidence.accounts[i]
    ensure(item.address===address&&item.paths.length===fields.length,'Wrong WATCH account')
    const account=await leaf(anchor.stateRoot,address,item.accountProof)
    ensure(Array.isArray(account)&&account.length===4&&account[3]===hash,'Unexpected WATCH code')
    for(const [j,[key,expected]] of fields.entries()){
      const value=await provenBalance(account[2],key,item.paths[j])
      ensure(BigInt(value)===BigInt(expected),'WATCH storage mismatch')
      slots++
    }
  }
  return {height:anchor.height,accounts:accounts.length,slots,seats:meta.members.length}
}
