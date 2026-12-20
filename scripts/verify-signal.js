// SPDX-License-Identifier: GPL-3.0-only
// The optional file must be paired with a roster pin from another channel.
import { readFile,stat } from 'node:fs/promises'
import assert from 'node:assert/strict'
import pins from '../docs/example/signal-pins.json' with { type:'json' }
import { contextFor,verifyLaunchSignal } from '../src/launch-signal.js'
import { compareCards } from '../src/quorum.js'
import { makeEvmVerifier } from './evm.js'
async function read(path){
  assert((await stat(path)).size<=49152)
  return JSON.parse(await readFile(path,'utf8'))
}
try{
  const argv=process.argv.slice(2)
  assert(argv.length===0||argv.length===2)
  const evm=await makeEvmVerifier()
  async function verify(card,pin){
    const context=contextFor(pin)
    const result=await verifyLaunchSignal(context,card)
    assert.deepEqual(result,await verifyLaunchSignal(context,card,evm))
    return result
  }
  const samples=argv.length?[[await read(argv[0]),argv[1]]]:
    await Promise.all(['review','hold'].map(async k=>[await read('docs/example/signal-'+k+'.json'),pins[k]]))
  const verified=[]
  for(const pair of samples)verified.push(await verify(...pair))
  const output={exercise:'One operator, simulated choices',engines:['Semaphore SDK','Solidity in memory'],
    perCard:{watch:5,enrollment:5,decision:3},verified}
  if(!argv.length){
    const pair=await read('docs/example/signal-conflict.json')
    for(const card of pair)await verify(card,pins.conflict)
    output.split=await compareCards(...pair,pins.conflict)
    assert.deepEqual(output.split,{conflict:true,overlap:1})
    assert.deepEqual(verified.map(x=>x.outcome),['review','hold'])
    await assert.rejects(verify(samples[0][0],pins.hold))
  }
  console.log(JSON.stringify(output,null,2))
}catch{
  console.error('Rejected. Use a bench proof card and a separately trusted pin for this test launch.')
  process.exitCode=1
}finally{await globalThis.curve_bn128?.terminate()}
