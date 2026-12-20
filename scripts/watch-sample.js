// Produces a fresh disposable rehearsal. The public example files are never overwritten.
import { randomBytes } from 'node:crypto'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { hexlify } from 'ethers'
import { Identity, Group, generateProof } from '@semaphore-protocol/core'
import { loadArtifacts } from '../src/artifacts.js'
import { DEPTH, HOSTS, binding } from '../src/policy.js'
import { roomPolicy, head, auditRoom } from '../src/room-policy.js'
import { registration } from '../src/watch.js'
import { localWatch } from './watch-evm.js'

try {
  const files=await loadArtifacts(name=>readFile('public/'+name))
  const round=hexlify(randomBytes(32))
  const ids=Array.from({length:5},()=>new Identity(randomBytes(32)))
  const entries=[]
  for (const id of ids){
    const member=String(id.commitment)
    const {scope,message}=registration(round,member)
    const {nullifier,points}=await generateProof(id,new Group([member]),message,scope,DEPTH,files)
    entries.push({member,nullifier,points})
  }
  entries.sort((a,b)=>BigInt(a.member)<BigInt(b.member)?-1:1)
  const batch={round,entries}
  const meta=await localWatch(batch)
  const policy=roomPolicy(meta),pin=policy.pin
  const host=HOSTS[0],{scope,message}=binding(policy,host)
  const records=[]
  for (const id of ids.slice(0,3)) records.push({host,proof:await generateProof(id,policy.group,message,scope,DEPTH,files)})
  const board={meta,pin,records,head:head(pin,records)}
  const {anchor}=await auditRoom(board)
  await mkdir('.local',{recursive:true})
  for(const [name,x] of Object.entries({batch,board,receipt:anchor}))
    await writeFile('.local/watch-'+name+'.json',JSON.stringify(x,null,2)+'\n')
  console.log('5 enrollments, 5 contract seats, 3 reports. Disposable test secrets discarded.',anchor)
} finally {await globalThis.curve_bn128?.terminate()}
