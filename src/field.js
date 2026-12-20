// SPDX-License-Identifier: GPL-3.0-only
// The five existing WATCH credentials sponsor a session. The attendees create
// an entirely new group, whose membership is frozen before any choices.
import { Group, generateProof, verifyProof } from '@semaphore-protocol/core'
import { DEPTH, HOSTS, THRESHOLD, digest,exactFields,requireThat,validField } from './policy.js'
import { isId } from './room-policy.js'
import { pilot, anchor, checkBsc } from './bsc-example.js'
import { validKey } from './field-mail.js'

const VERSION='canary/field/1'
export const DOMAIN=HOSTS[0]
export const SIZE=5
const watch=pilot.board.meta
const list=a=>requireThat(Array.isArray(a)&&a.length===SIZE,'Expected exactly five items')
const fixed=(...x)=>BigInt(digest([VERSION,...x])).toString()
const input=(op,context,value)=>({scope:fixed('scope',op,context),message:fixed('message',op,context,value)})
const grantInputs=o=>input('session',anchor.pin,digest([o.mode,o.round,o.key,DOMAIN,SIZE,THRESHOLD]))
const order=(a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)===BigInt(b)?0:1
const canonical=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,76})$/.test(x)
const pointLimit=21888242871839275222246405745257275088696311157297823662689037894645226208583n
function header(o){
  requireThat(o.format===VERSION&&['bench','witness'].includes(o.mode)&&isId(o.round)&&
    BigInt(o.round)>0n&&validKey(o.key),'Unexpected field session')
  return digest([VERSION,anchor.pin,o.mode,o.round,o.key,DOMAIN,SIZE,THRESHOLD])
}
export const sessionId=header
export const badge=(o,member)=>digest([header(o),member]).slice(2,14).toUpperCase().match(/.{4}/g).join(' ')
async function prove(id,group,q,files){
  requireThat(files?.wasm&&files?.zkey,'Load the pinned proving files first')
  return generateProof(id,group,BigInt(q.message),BigInt(q.scope),DEPTH,files)
}
export async function validate(p,group,binding,verify){
  exactFields(p,['merkleTreeDepth','merkleTreeRoot','nullifier','message','scope','points'])
  requireThat(p.merkleTreeDepth===DEPTH&&p.merkleTreeRoot===String(group.root)&&
    p.message===binding.message&&p.scope===binding.scope&&validField(p.nullifier)&&
    Array.isArray(p.points)&&p.points.length===8&&p.points.every(x=>canonical(x)&&BigInt(x)<pointLimit),
    'Wrong group, challenge or message')
  requireThat(await verify(p)===true,'Proof failed')
}
async function distinct(proofs,group,inputs,verify){
  list(proofs)
  let last='0'
  for(const [i,p] of proofs.entries()){
    await validate(p,group,inputs(i),verify)
    requireThat(order(last,p.nullifier)<0,'Repeated or unordered response')
    last=p.nullifier
  }
}
export async function issueOffer(ids,mode,round,key,files){
  list(ids)
  const o={format:VERSION,mode,round,key,grants:[]}
  header(o)
  const group=new Group(watch.members)
  for(const id of ids) o.grants.push(await prove(id,group,grantInputs(o),files))
  o.grants.sort((a,b)=>order(a.nullifier,b.nullifier))
  await verifyOffer(o)
  return o
}
export async function verifyOffer(o,verify=verifyProof){
  exactFields(o,['format','mode','round','key','grants'])
  const session=header(o)
  await checkBsc(watch)
  await distinct(o.grants,new Group(watch.members),()=>grantInputs(o),verify)
  return session
}
export async function enroll(id,o,files){
  const member=String(id.commitment)
  const proof=await prove(id,new Group([member]),input('join',header(o),member),files)
  return {member,proof}
}
export async function checkJoin(o,response,verify=verifyProof){
  exactFields(response,['member','proof'])
  const {member,proof}=response
  requireThat(validField(member)&&!watch.members.includes(member),'Fresh pass required')
  await validate(proof,new Group([member]),input('join',header(o),member),verify)
  return badge(o,member)
}
export async function makeRoster(offer,joins){
  const roster={offer,joins:[...joins].sort((a,b)=>order(a.member,b.member))}
  await checkRoster(roster)
  return roster
}
export async function checkRoster(roster,verify=verifyProof){
  exactFields(roster,['offer','joins'])
  const {offer,joins}=roster
  const session=await verifyOffer(offer,verify)
  list(joins)
  const members=[],badges=new Set()
  for(const j of joins){
    const code=await checkJoin(offer,j,verify)
    requireThat(order(members.at(-1)||'0',j.member)<0&&!badges.has(code),'Duplicate or unordered enrollment')
    members.push(j.member);badges.add(code)
  }
  return {session,pin:digest([VERSION,'roster',session,members]),group:new Group(members),members}
}
export async function myRoster(roster,o,id){
  const p=await checkRoster(roster)
  requireThat(p.session===header(o)&&p.members.includes(String(id.commitment)),'Your pass is missing from the session')
  return p
}
export const signal=(pin,choice)=>{
  requireThat(['report','pass'].includes(choice),'Unexpected choice')
  return input('decision',pin,[DOMAIN,choice])
}
export async function decide(id,p,choice,files){
  return {choice,proof:await prove(id,p.group,signal(p.pin,choice),files)}
}
export async function makeLog(roster,entries){
  const log={roster,actions:[...entries].sort((a,b)=>order(a.proof.nullifier,b.proof.nullifier))}
  await checkLog(log)
  return log
}
export async function checkLog(log,verify=verifyProof){
  exactFields(log,['roster','actions'])
  const {roster,actions}=log
  const p=await checkRoster(roster,verify)
  list(actions)
  for(const a of actions)exactFields(a,['choice','proof'])
  await distinct(actions.map(x=>x.proof),p.group,i=>signal(p.pin,actions[i].choice),verify)
  // Canonical encoding independent of object key order. Includes every proof.
  const head=digest([VERSION,'check',p.pin,actions.map(({choice,proof:x})=>[choice,x.nullifier,x.points])])
  const reports=actions.filter(a=>a.choice==='report').length
  return {...p,head,reports,review:reports>=THRESHOLD}
}
export async function acknowledge(id,p,own,log,files){
  const result=await checkLog(log)
  requireThat(result.pin===p.pin&&log.actions.some(x=>x.choice===own.choice&&
    x.proof.nullifier===own.proof.nullifier&&digest(x.proof.points)===digest(own.proof.points)),'Personal inclusion failed')
  return {proof:await prove(id,result.group,input('receipt',result.pin,result.head),files)}
}
export async function finalize(log,acks){
  const bundle={format:'canary/field-receipt/1',log,acks:[...acks].sort((a,b)=>order(a.proof.nullifier,b.proof.nullifier))}
  await verifyField(bundle)
  return bundle
}
export async function verifyField(bundle,verify=verifyProof){
  exactFields(bundle,['format','log','acks'])
  requireThat(bundle.format==='canary/field-receipt/1','Unknown receipt')
  const {log,acks}=bundle
  const result=await checkLog(log,verify)
  list(acks)
  for(const a of acks)exactFields(a,['proof'])
  await distinct(acks.map(a=>a.proof),result.group,()=>input('receipt',result.pin,result.head),verify)
  return {mode:log.roster.offer.mode,session:result.session,pin:result.pin,head:result.head,
    sponsorProofs:SIZE,newCredentials:SIZE,domain:DOMAIN,reports:result.reports,passes:SIZE-result.reports,
    review:result.review,confirmations:SIZE,independentPeople:'Requires separate human observation'}
}
