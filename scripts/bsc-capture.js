// Public contract data only. Never connects a wallet or sends a transaction.
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { keccak256, getAddress, toQuantity } from 'ethers'
import { layout,verifyStorage } from '../src/bsc-storage.js'
import { ensure } from '../src/state-proof.js'
import { watchPolicy } from '../src/watch.js'

const {board:{meta}}=JSON.parse(await readFile('docs/example/bsc-pilot.json'))
const targets=layout(meta)
const providers=['https://bsc-testnet.publicnode.com','https://bsc-testnet-dataseed.bnbchain.org']
async function rpc(endpoint,calls){
  const body=calls.map(([method,params=[]],i)=>({id:i+1,jsonrpc:'2.0',method,params}))
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)})
  ensure(r.ok,'RPC status '+r.status)
  const out=await r.json()
  return body.map(({id,method})=>{
    const msg=out.find(m=>m.id===id)
    ensure(msg?.result&&!msg.error,method+' unavailable '+(msg?.error?.message||''))
    return msg.result
  })
}
const block=tag=>['eth_getBlockByNumber',[tag,false]]
async function capture(tag){
  const [id,header,...proofs]=await rpc(providers[0],[['eth_chainId'],block(tag),
    ...targets.map(t=>['eth_getProof',[t.address,t.slots.map(([key])=>key),tag]])])
  ensure(id==='0x61'&&Number(header.number)>=meta.ledger.height,'Wrong testnet block')
  const accounts=proofs.map((p,i)=>{
    const {address,slots}=targets[i]
    ensure(getAddress(p.address)===address&&keccak256(p.accountProof[0])===header.stateRoot,'Mismatched proof head')
    const paths=slots.map(([k,x])=>{
      const entry=p.storageProof.find(f=>BigInt(f.key)===BigInt(k))
      ensure(entry&&BigInt(entry.value)===BigInt(x),'Wrong storage value')
      return entry.proof
    })
    return {address,accountProof:p.accountProof,paths}
  })
  const anchor={chainId:97,height:Number(header.number),blockHash:header.hash,stateRoot:header.stateRoot}
  const evidence={...anchor,accounts}
  await verifyStorage(meta,evidence,{...anchor,pin:watchPolicy(meta).pin})
  return evidence
}
async function confirm(header){
  await Promise.all(providers.map(async url=>{
    for(let i=0;i<10;i++){
      const [id,fixed,finalized]=await rpc(url,[['eth_chainId'],block(toQuantity(header.height)),block('finalized')])
      ensure(id==='0x61'&&Number(fixed.number)===header.height&&fixed.hash===header.blockHash&&
        fixed.stateRoot===header.stateRoot,'WATCH providers disagree')
      if(Number(finalized.number)>=header.height)return
      await delay(1200)
    }
    throw Error('Block not finalized')
  }))
}
let out
if(process.argv[2]==='--check'){
  out=JSON.parse(await readFile('docs/example/bsc-storage.json'))
  await confirm(out)
  console.log('Two providers match the saved finalized block and state root.',out.height,out.stateRoot)
}else{
  ensure(!process.argv[2],'Use --check or omit')
  for(const tag of [toQuantity(meta.ledger.height),'latest','latest','latest','latest']){
    try{out=await capture(tag);break}
    catch(e){console.error(tag,e.message);await delay(1000)}
  }
  ensure(out,'No coherent proof captured')
  await confirm(out)
  console.log(JSON.stringify(out,null,2))
}
