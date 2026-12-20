import { readFileSync } from 'node:fs'
import { createEVM } from '@ethereumjs/evm'
import { createCustomCommon, Mainnet } from '@ethereumjs/common'
import { createAddressFromString } from '@ethereumjs/util'
import { Interface, AbiCoder, getAddress, getBytes, hexlify, keccak256, concat, toBeHex } from 'ethers'
import solc from 'solc'
import { ROOM, launch, roomPolicy, reference } from '../src/room-policy.js'
import { LOCAL_WATCH, LIVE_WATCH, validateEntries } from '../src/watch.js'
import { requireThat } from '../src/policy.js'

let compiled
export function buildWatch(){
  if(compiled)return compiled
  const name='contracts/CanaryCohort.sol'
  const sources={[name]:{content:readFileSync(new URL('../'+name,import.meta.url),'utf8')}}
  for(const path of [
    ...['token/ERC20/ERC20.sol','token/ERC20/IERC20.sol','token/ERC20/extensions/IERC20Metadata.sol',
      'interfaces/draft-IERC6093.sol','utils/Context.sol'].map(x=>'@openzeppelin/contracts/'+x),
    ...['SemaphoreVerifier','SemaphoreVerifierKeyPts','Constants'].map(x=>'@semaphore-protocol/contracts/base/'+x+'.sol')
  ]) sources[path]={content:readFileSync(new URL(import.meta.resolve(path)),'utf8')}
  const settings={evmVersion:'cancun',optimizer:{enabled:true,runs:200},
    outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}
  const input={language:'Solidity',settings,sources}
  const out=JSON.parse(solc.compile(JSON.stringify(input)))
  const errors=out.errors?.filter(e=>e.severity==='error')??[]
  if(errors.length)throw Error(errors.map(x=>x.formattedMessage).join('\n'))
  const token=out.contracts[name].CanaryCohort
  const seat=out.contracts[name].CanarySeat
  const verifier=out.contracts['@semaphore-protocol/contracts/base/SemaphoreVerifier.sol'].SemaphoreVerifier
  const runtime=x=>'0x'+x.evm.deployedBytecode.object
  compiled={input,iface:new Interface(token.abi),bytecode:'0x'+token.evm.bytecode.object,
    token:runtime(token),seat:runtime(seat),verifier:runtime(verifier)}
  return compiled
}
export function initData(batch){
  const {iface,bytecode}=buildWatch()
  return concat([bytecode,iface.encodeDeploy([batch.round,batch.entries])])
}
export function allocation(batch,token,encoded,total,checkpoint=null) {
  const b=buildWatch()
  const [round,verifier,holders,ids,amounts]=b.iface.decodeFunctionResult('snapshot',encoded)
  const members=ids.map(String)
  requireThat(round===batch.round&&members.length===batch.entries.length&&
    members.every((m,i)=>m===batch.entries[i].member),'Unexpected deployment roster')
  const ledger={token:getAddress(token),verifier,holders:[...holders],balances:amounts.map(Number),
    totalSupply:Number(total),round,creationHash:keccak256(initData(batch)),runtimeHash:keccak256(b.token),
    tx:checkpoint?.tx??null,height:checkpoint?.height??null,blockHash:checkpoint?.blockHash??null}
  const meta={format:ROOM,roomId:round,asset:launch,mode:checkpoint?LIVE_WATCH:LOCAL_WATCH,members,ledger}
  roomPolicy(meta)
  return meta
}

// The two read-only OpenFour getters are fixtures in the isolated VM. The
// public node simulation executes those calls against actual chain state.
async function stub(vm,address,types,values) {
  const data=AbiCoder.defaultAbiCoder().encode(types,values)
  const size=toBeHex((data.length-2)/2,1).slice(2)
  const code=getBytes('0x60'+size+'600c60003960'+size+'6000f3'+data.slice(2))
  await vm.stateManager.putCode(createAddressFromString(address),code)
}

export async function executeWatch(batch,{chainId=97,preset=launch.presetId}={}){
  const common=createCustomCommon({chainId},Mainnet,{hardfork:'cancun'})
  const vm=await createEVM({common})
  await stub(vm,reference.registry,['address'],[launch.core])
  await stub(vm,launch.core,['uint32','address','uint256','address'],[1,launch.core,preset,launch.token])
  const b=buildWatch()
  const {execResult,createdAddress:to}=await vm.runCall({data:getBytes(initData(batch)),gasLimit:16000000n})
  if(execResult.exceptionError){
    const why=execResult.returnValue.length>=4&&b.iface.parseError(hexlify(execResult.returnValue))?.name
    throw Error('WATCH constructor rejected: '+(why||execResult.exceptionError.error))
  }
  const runtime=async addr=>hexlify(await vm.stateManager.getCode(createAddressFromString(addr)))
  requireThat(await runtime(to.toString())===b.token,'Unexpected token runtime')
  async function read(name,args=[]){
    const data=getBytes(b.iface.encodeFunctionData(name,args))
    const result=await vm.runCall({to,data,isStatic:true,skipNonceIncrement:true})
    requireThat(!result.execResult.exceptionError,'Read failed for '+name)
    return hexlify(result.execResult.returnValue)
  }
  const meta=allocation(batch,to.toString(),await read('snapshot'),await read('totalSupply'))
  requireThat(await runtime(meta.ledger.verifier)===b.verifier,'Unexpected verifier runtime')
  for(const holder of meta.ledger.holders){
    requireThat(await runtime(holder)===b.seat && BigInt(await read('balanceOf',[holder]))===1n,'Unexpected seat')
  }
  return {meta,executionGas:Number(execResult.executionGasUsed),read}
}
export async function localWatch(batch) {
  await validateEntries(batch)
  return (await executeWatch(batch)).meta
}
