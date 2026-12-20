import { Identity, Group, generateProof } from '@semaphore-protocol/core'
import { DEPTH, binding, digest, requireThat } from './policy.js'
import { loadArtifacts } from './artifacts.js'
import { joinInputs } from './join.js'
import { auditWatch,addReports } from './watch-bundle.js'
import { roomPolicy, auditRoom } from './room-policy.js'

let id, files
async function prove(group, inputs){
  files ??= await loadArtifacts(async name=>{
    const r=await fetch('/'+name,{credentials:'omit'})
    if(!r.ok) throw Error('Proof files unavailable')
    return new Uint8Array(await r.arrayBuffer())
  })
  return generateProof(id,group,BigInt(inputs.message),BigInt(inputs.scope),DEPTH,files)
}
async function run({op, seed, roomId, invite, board, anchor, host, bundle, records}) {
  if(op==='identity') {
    id=new Identity(Uint8Array.from(seed))
    return String(id.commitment)
  }
  if(op==='enroll'){
    const member=String(id.commitment)
    const inputs=joinInputs(roomId,digest(invite),member)
    return {member,proof:await prove(new Group([member]),inputs)}
  }
  if(op==='replayBsc')return (await import('./bsc-example.js')).replay()
  if(op==='watch'){
    const result=await auditWatch(bundle,anchor)
    if(bundle.board.meta.mode==='watch-bsc97-v1'){
      const bsc=await import('./bsc-example.js')
      if(bundle.board.pin===bsc.anchor.pin)result.storage=await bsc.checkBsc(bundle.board.meta)
    }
    return result
  }
  if(op==='batch') return addReports(bundle,anchor,records)
  if(op==='audit') return auditRoom(board,anchor)
  if(op==='signal'){
    const p=roomPolicy(board.meta)
    requireThat(p.pin===anchor.pin && p.group.indexOf(id.commitment)>=0,'Pass missing from pinned group')
    return {host,proof:await prove(p.group,binding(p,host))}
  }
  throw Error('Unsupported action')
}
self.onmessage=async({data})=>{
  try { self.postMessage({ok:true,value:await run(data)}) }
  catch(e) {self.postMessage({ok:false,error:e.message})}
}
