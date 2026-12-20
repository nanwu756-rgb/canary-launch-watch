// Read-only contract-creation simulation. Only the bundled disposable cohort is allowed.
import { keccak256, toQuantity, isHexString } from 'ethers'
import { buildWatch,initData,localWatch } from './watch-evm.js'
import { requireThat } from '../src/policy.js'
import batch from '../docs/example/watch-batch.json' with {type:'json'}
const nodes=['https://bsc-testnet-dataseed.bnbchain.org','https://bsc-testnet.publicnode.com']
async function read(endpoint,method,params=[]){
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
    signal:AbortSignal.timeout(25000),body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  requireThat(res.ok,method+' HTTP '+res.status)
  const msg=await res.json()
  requireThat(msg.id===1&&msg.result!=null&&!msg.error,method+' failed '+(msg.error?.message||'')+' '+String(msg.error?.data||'').slice(0,18))
  return msg.result
}
try{
  const meta=await localWatch(batch)
  requireThat(meta.ledger.creationHash==='0xa348209cf007e951dc99d1c2d9821865c27f7f9cbaa31901c86c2adef6792cfa','Refusing a non-fixture batch')
  const data=initData(batch)
  const tag=process.argv[2]?toQuantity(BigInt(process.argv[2])):(await read(nodes[0],'eth_getBlockByNumber',['finalized',false])).number
  const responses=[]
  for(const endpoint of nodes){
    requireThat(await read(endpoint,'eth_chainId')==='0x61','Not BSC testnet')
    const block=await read(endpoint,'eth_getBlockByNumber',[tag,false])
    requireThat(block.number===tag && isHexString(block.hash,32)&&(!responses.length||block.hash===responses[0].hash),'Block mismatch')
    const params=[{data},tag]
    const runtime=await read(endpoint,'eth_call',params)
    requireThat(runtime===buildWatch().token,'Inconsistent token code')
    const gas=BigInt(await read(endpoint,'eth_estimateGas',params))
    requireThat(gas>0n,'No gas estimate')
    const gasPrice=BigInt(await read(endpoint,'eth_gasPrice'))
    responses.push({endpoint,hash:block.hash,runtime:keccak256(runtime),estimatedGas:String(gas),observedGasPriceWei:String(gasPrice)})
    console.error('Verified read-only deployment on',endpoint,gas.toString())
  }
  console.log(JSON.stringify({mode:'eth_call only, no deployment',chainId:97,height:Number(tag),creationHash:keccak256(data),bytes:(data.length-2)/2,responses},null,2))
}finally{await globalThis.curve_bn128?.terminate()}
