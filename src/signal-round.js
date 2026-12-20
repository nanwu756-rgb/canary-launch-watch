// SPDX-License-Identifier: GPL-3.0-only
// Synthetic bench only. The live demo generates fresh ephemeral participants
// in a disposable worker. No wallet, account, mailbox or operator key is used.
import { Identity } from '@semaphore-protocol/core'
import offer from '../docs/example/field-invite.json' with {type:'json'}
import { enroll,makeRoster,checkRoster,decide,makeLog,acknowledge,finalize,SIZE } from './field.js'
import { requireThat } from './policy.js'
import { issueCard } from './quorum.js'

export async function simulate(total,files,progress=()=>{},conflict=false) {
  requireThat(offer.mode==='bench'&&Number.isInteger(total)&&total>=0&&total<=SIZE,'Choose 0 to 5')
  requireThat(typeof conflict==='boolean'&&(!conflict||total===3),'Conflict fixture requires a 3:2 vote')
  const ids=[],joins=[],actions=[],acks=[]
  for(let i=0;i<SIZE;i++){
    const id=new Identity(crypto.getRandomValues(new Uint8Array(32)))
    ids.push(id)
    joins.push(await enroll(id,offer,files))
    progress(i+1)
  }
  const roster=await makeRoster(offer,joins)
  const p=await checkRoster(roster)
  for(const [i,id] of ids.entries()){
    actions.push(await decide(id,p,i<total?'report':'pass',files))
    progress(SIZE+i+1)
  }
  const log=await makeLog(roster,actions)
  for(const [i,id] of ids.entries()){
    acks.push(await acknowledge(id,p,actions[i],log,files))
    progress(SIZE*2+i+1)
  }
  const receipt=await finalize(log,acks)
  const card=await issueCard(receipt)
  if(conflict){
    // Deliberately construct an alternate public claim using a credential that
    // took BOTH positions. No second finalized private receipt is claimed.
    const switched=await decide(ids[2],p,'pass',files)
    const proofs=[switched,actions[3],actions[4]].map(a=>a.proof)
      .sort((a,b)=>BigInt(a.nullifier)<BigInt(b.nullifier)?-1:1)
    return {card,pin:p.pin,other:{...card,outcome:'hold',proofs}}
  }
  // Never post the enrollment-to-choice ordering outside this function.
  return {card,pin:p.pin,receipt}
}
