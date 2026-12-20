// Local participant, organizer and observer commands. Never connects to a wallet.
// Only "activate" and "audit ... --rpc" query chain state after a deployment.
import { randomBytes } from 'node:crypto'
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { hexlify, keccak256 } from 'ethers'
import { Identity, Group, generateProof } from '@semaphore-protocol/core'
import { DEPTH, requireThat, exactFields } from '../src/policy.js'
import { isId, auditRoom, launch } from '../src/room-policy.js'
import { registration, LOCAL_WATCH, LIVE_WATCH } from '../src/watch.js'
import { bundleFor, auditWatch } from '../src/watch-bundle.js'
import { loadArtifacts } from '../src/artifacts.js'
import { localWatch, initData } from './watch-evm.js'
import { makeEvmVerifier } from './evm.js'
import { activateWatch } from './watch-activation.js'

const [op,name,...args]=process.argv.slice(2)
const folder='.local/watch/'+name
async function save(file,data){
  await writeFile(file,JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'})
}
async function read(file,max=131072){
  const info=await stat(file)
  requireThat(info.isFile()&&info.size<=max,'Invalid input size')
  return JSON.parse(await readFile(file,'utf8'))
}
async function newFolder(){
  await mkdir('.local/watch',{recursive:true,mode:0o700})
  await mkdir(folder,{mode:0o700})
}
let files
async function enroll(round,base){
  files??=await loadArtifacts(name=>readFile('public/'+name))
  const seed=randomBytes(32),id=new Identity(seed), member=String(id.commitment)
  const {scope,message}=registration(round,member)
  const {nullifier,points}=await generateProof(id,new Group([member]),message,scope,DEPTH,files)
  await save(base+'-PRIVATE.json',{round,seed:hexlify(seed)})
  const entry={member,nullifier,points}
  await save(base+'-enrollment.json',{round,entry})
  return entry
}
async function issue(round,entries){
  entries.sort((a,b)=>BigInt(a.member)<BigInt(b.member)?-1:1)
  const batch={round,entries}
  const meta=await localWatch(batch)
  const data=initData(batch)
  const summary={chainId:97,action:'Contract creation only',asset:'WATCH',seats:entries.length,
    value:'0x0',round,openFourReference:launch.token,creationHash:keccak256(data),
    runtimeHash:meta.ledger.runtimeHash,bytes:(data.length-2)/2}
  const bundle=bundleFor(batch,meta)
  const {anchor}=await auditWatch(bundle)
  await save(folder+'/rehearsal.json',bundle)
  await save(folder+'/local-receipt.json',anchor)
  await save(folder+'/plan.json',{...summary,data})
  console.log('Local EVM passed. No broadcast.',summary)
}
async function checked(batch,tx){
  const {liveWatch}=await import('./watch-chain.js')
  return liveWatch(batch,tx)
}
async function validate(bundle,receipt,online){
  const audit=await auditWatch(bundle,receipt)
  const {batch,board}=bundle
  const live=board.meta.mode===LIVE_WATCH
  requireThat(!live||online,'A BSC claim requires explicit --rpc for independent verification')
  const meta=live?await checked(batch,board.meta.ledger.tx):await localWatch(batch)
  requireThat(isDeepStrictEqual(meta,board.meta),'Mismatch with independently executed contract')
  await auditRoom(board,receipt,await makeEvmVerifier())
  console.log(JSON.stringify({mode:meta.mode,block:meta.ledger.height,tx:meta.ledger.tx,
    supply:meta.ledger.totalSupply,balances:meta.ledger.balances,credentialProofs:batch.entries.length,
    checks:['Semaphore SDK','Solidity',live?'two BSC testnet providers':'local EVM with fixture launch getters'],...audit},null,2))
}
async function main(){
  requireThat(op&&name,'See docs/WATCH.md for commands')
  if(op==='audit'){
    requireThat(args.length===1||args.length===2&&args[1]==='--rpc','Use audit BUNDLE RECEIPT [--rpc]')
    const receipt=await read(args[0],1024)
    requireThat(receipt&&typeof receipt==='object','Missing receipt')
    return validate(await read(name),receipt,args[1]==='--rpc')
  }
  requireThat(/^[A-Za-z0-9_-]{1,48}$/.test(name),'Invalid local folder name')
  if(op==='example'){
    requireThat(name==='verify'&&!args.length,'Use example verify')
    const batch=await read('docs/example/watch-batch.json')
    const board=await read('docs/example/watch-board.json')
    return validate({batch,board},await read('docs/example/watch-receipt.json'),false)
  }
  if(op==='invite'||op==='prepare'){
    requireThat(!args.length,'Use invite NAME or prepare NAME')
    await newFolder()
    const round=hexlify(randomBytes(32))
    await save(folder+'/round.json',{round})
    if(op==='invite')return console.log('Share only the round file after consent:',folder+'/round.json')
    const entries=[]
    for(let i=1;i<=5;i++)entries.push(await enroll(round,folder+'/seat-'+i))
    return issue(round,entries)
  }
  if(op==='join'){
    requireThat(args.length===1,'Use join NAME ROUND.json')
    const invitation=await read(args[0],1024)
    exactFields(invitation,['round'])
    await newFolder()
    await enroll(invitation.round,folder+'/seat')
    return console.log('Keep PRIVATE on this device. Only the enrollment response is for the organizer.')
  }
  if(op==='assemble'){
    requireThat(args.length>=5&&args.length<=8,'Provide five to eight enrollment responses')
    const {round}=await read(folder+'/round.json',1024)
    const entries=[]
    for(const file of args){
      const enrollment=await read(file,8192)
      exactFields(enrollment,['round','entry'])
      requireThat(enrollment.round===round,'Different round')
      entries.push(enrollment.entry)
    }
    return issue(round,entries)
  }
  if(op==='activate'||op==='review'){
    const {batch,board}=await read(folder+'/rehearsal.json')
    const plan=await read(folder+'/plan.json')
    const meta=await localWatch(batch)
    requireThat(board.meta.mode===LOCAL_WATCH&&isDeepStrictEqual(board.meta,meta)&&plan.data===initData(batch)&&
      plan.chainId===97&&plan.value==='0x0'&&plan.creationHash===meta.ledger.creationHash&&plan.runtimeHash===meta.ledger.runtimeHash&&
      plan.asset==='WATCH'&&plan.openFourReference===launch.token&&plan.round===batch.round&&plan.seats===batch.entries.length&&
      !('to' in plan)&&!('from' in plan),'Invalid plan')
    if(op==='review')return console.log('Offline review passed. BSC testnet, contract creation, zero value.',plan.creationHash)
    const tx=args[0]?.toLowerCase()
    requireThat(args.length===1&&isId(tx),'Use activate NAME DEPLOYMENT_TX_HASH')
    const anchor=await activateWatch(folder,batch,tx,checked)
    return console.log('BSC testnet confirmed. Fresh log with zero reports.',anchor)
  }
  throw Error('Unknown command')
}
try {await main()} catch(e){console.error('Rejected:',e.code==='EEXIST'?'Refusing to overwrite an existing file or folder':e.message);process.exitCode=1}
finally{await globalThis.curve_bn128?.terminate()}
