import { auditRoom, head, roomPolicy } from './room-policy.js'
import { requireThat, exactFields } from './policy.js'
import { LIVE_WATCH, LOCAL_WATCH, validateEntries } from './watch.js'
import { check } from './audit.js'

export function bundleFor(batch,meta){
  const {pin}=roomPolicy(meta)
  return {batch,board:{meta,pin,records:[],head:head(pin,[])}}
}
export async function auditWatch(bundle,anchor){
  exactFields(bundle,['batch','board'])
  const {batch,board}=bundle
  requireThat([LIVE_WATCH,LOCAL_WATCH].includes(board.meta.mode),'Expected a WATCH pilot')
  await validateEntries(batch)
  requireThat(batch.round===board.meta.roomId&&batch.entries.length===board.meta.members.length&&
    batch.entries.every((e,i)=>e.member===board.meta.members[i]),'Wrong WATCH batch')
  return auditRoom(board,anchor)
}
// Append only accepted reports. The caller keeps the prior snapshot until the new history verifies.
export async function addReports(bundle,anchor,records){
  const next=structuredClone(bundle)
  const {board}=next,p=roomPolicy(board.meta)
  const used=new Set(board.records.map(r=>r.proof.nullifier))
  let duplicates=0, invalid=0, accepted=0
  for(const record of records){
    try {
      await check(p,record,used)
      board.records.push(record)
      accepted++
    } catch(e) {
      if(e.message==='Duplicate nullifier') duplicates++
      else invalid++
    }
  }
  board.head=head(board.pin,board.records)
  const result=await auditWatch(next,anchor)
  return {next,result,duplicates,invalid,accepted}
}
