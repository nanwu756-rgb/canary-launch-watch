// SPDX-License-Identifier: GPL-3.0-only
// Create three independent rehearsals. This script writes public proof cards
// only. Never export the private logs, simulated counts or identity secrets.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {loadArtifacts} from '../src/artifacts.js'
import {simulate} from '../src/signal-round.js'
import {contextFor,verifyLaunchSignal} from '../src/launch-signal.js'
import {compareCards} from '../src/quorum.js'
import assert from 'node:assert/strict'
try{
  const files=await loadArtifacts(n=>readFile('public/'+n))
  const out=process.argv[2]==='--fixtures'?'docs/example':'.local/signal-test'
  await mkdir(out,{recursive:true})
  const pins={}
  const random=()=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*3/2**32)
  for(const [name,total] of [['review',3+random()],['hold',random()],['conflict',3]]){
    const {pin,card,other}=await simulate(total,files,undefined,name==='conflict')
    const expected=contextFor(pin)
    const {outcome}=await verifyLaunchSignal(expected,card)
    assert.equal(outcome,name==='hold'?'hold':'review')
    pins[name]=pin
    if(other){
      assert.deepEqual(await compareCards(card,other,pin),{conflict:true,overlap:1})
      await verifyLaunchSignal(expected,other)
    }
    await writeFile(out+'/signal-'+name+'.json',JSON.stringify(other?[card,other]:card)+'\n')
    console.log('Synthetic exercise verified:',name,pin)
  }
  await writeFile(out+'/signal-pins.json',JSON.stringify(pins,null,2)+'\n')
}finally{await globalThis.curve_bn128?.terminate()}
