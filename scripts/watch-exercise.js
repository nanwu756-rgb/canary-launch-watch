// Operator-created synthetic cohorts only. Never imports a wallet, signs or posts.
import { readFile,writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { getBytes } from 'ethers'
import { Identity, generateProof } from '@semaphore-protocol/core'
import { requireThat, binding, DEPTH, HOSTS } from '../src/policy.js'
import { roomPolicy } from '../src/room-policy.js'
import { addReports, auditWatch } from '../src/watch-bundle.js'
import { LIVE_WATCH,LOCAL_WATCH } from '../src/watch.js'
import { loadArtifacts } from '../src/artifacts.js'

const [name,mode]=process.argv.slice(2)
const folder='.local/watch/'+name+'/'
const read=async key=>JSON.parse(await readFile(folder+key+'.json','utf8'))
const write=async(key,value)=>writeFile(folder+key+'.json',JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600})
try {
  requireThat(name&&/^[A-Za-z0-9_-]{1,48}$/.test(name)&&['--local','--live'].includes(mode),'Use watch:exercise NAME --local or --live')
  const live=mode==='--live'
  const key=live?'live':'local', log=live?'live':'rehearsal'
  const bundle=await read(log)
  const receipt=await read(key+'-receipt')
  const start=await auditWatch(bundle,receipt)
  const meta=bundle.board.meta
  requireThat(start.verified===0&&meta.members.length===5&&meta.mode===(live?LIVE_WATCH:LOCAL_WATCH),'Expected fresh five-seat allocation')
  function verify(log,receipt){
    const args=['scripts/watch.js','audit',folder+log+'.json',folder+receipt+'.json']
    if(live)args.push('--rpc')
    return JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',timeout:180000}))
  }
  requireThat(verify(log,key+'-receipt').verified===0,'Initial verification failed')
  const policy=roomPolicy(meta),host=HOSTS[0], {message,scope}=binding(policy,host)
  const files=await loadArtifacts(n=>readFile('public/'+n))
  const entries=new Set(),records=[]
  for(let i=1;i<=5;i++){
    const secret=await read('seat-'+i+'-PRIVATE')
    const id=new Identity(getBytes(secret.seed))
    requireThat(secret.round===meta.roomId&&policy.group.indexOf(id.commitment)>=0&&!entries.has(String(id.commitment)),'Wrong exercise credential')
    entries.add(String(id.commitment))
    if(i<=3)records.push({host,proof:await generateProof(id,policy.group,message,scope,DEPTH,files)})
  }
  const submissions=[...records,records[0],{...records[1],host:HOSTS[1]}]
  const outcome=await addReports(bundle,receipt,submissions)
  requireThat(outcome.accepted===3&&outcome.duplicates===1&&outcome.invalid===1&&outcome.result.review[0]===host,'Exercise failed')
  const prefix=key+'-exercise'
  await write(prefix,outcome.next)
  await write(prefix+'-receipt',outcome.result.anchor)
  const final=verify(prefix,prefix+'-receipt')
  requireThat(final.verified===3&&final.credentialProofs===5,'Final verification failed')
  const report={scope:'One operator, five test credentials, no real sightings',accepted:3,replayRejected:true,changedDomainRejected:true,final}
  await write(prefix+'-audit',report)
  console.log(JSON.stringify(report,null,2))
} catch(e){console.error('Exercise stopped:',e.code==='EEXIST'?'An earlier exercise already exists. Retain its receipt.':e.message);process.exitCode=1}
finally{await globalThis.curve_bn128?.terminate()}
