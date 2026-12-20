// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import {openModerator} from '../src/receipt-transfer.js'
import {expectedRejection,diagnose} from '../src/signal-drills.js'
import card from '../docs/example/signal-review.json' with {type:'json'}
import pins from '../docs/example/signal-pins.json' with {type:'json'}

function fixture(){
  const child={},messages=[],sent=[],origin='https://canary.example'
  let handler,timer,closed=0
  const host={
    location:{origin},
    open(path,target){assert.equal(path,'/moderator.html#round');assert.equal(target,'_blank');return child},
    addEventListener(type,fn){assert.equal(type,'message');handler=fn},
    removeEventListener(type,fn){assert.equal(type,'message');if(handler===fn)handler=null},
    setTimeout(fn,time){assert.equal(time,30000);timer=fn;return 1},
    clearTimeout(){timer=null}
  }
  const data={pin:'test',receipt:{log:'exercise'}}
  const stop=openModerator(data,s=>messages.push(s),host)
  const port={postMessage:value=>sent.push(value),close:()=>closed++}
  const receive=(overrides={})=>handler?.({data:'canary/moderator-ready/1',source:child,origin,ports:[port],...overrides})
  return {data,messages,sent,stop,receive,expire:()=>timer?.(),closed:()=>closed}
}
test('Handoff | only the expected same-origin child and exactly one port can receive the receipt',()=>{
  const f=fixture()
  for(const extra of [{source:{}},{origin:'https://unrelated.example'},{data:'other'},{ports:[]},{ports:[{},{}]}])f.receive(extra)
  assert.deepEqual(f.sent,[])
  f.receive();f.receive();f.expire()
  assert.deepEqual(f.sent,[f.data])
  assert.equal(f.closed(),1)
  assert.equal(f.messages.length,1)
})
test('Handoff | cancellation and timeout retire a waiting receiver',()=>{
  const a=fixture()
  a.stop();a.receive();a.expire()
  assert.deepEqual(a.sent,[])
  assert.deepEqual(a.messages,[])
  const b=fixture()
  b.expire();b.receive()
  assert.deepEqual(b.sent,[])
  assert.match(b.messages[0],/expired/)
})
test('Handoff | blocked window offers a file fallback without sending anything',()=>{
  let message
  assert.equal(openModerator({},s=>{message=s},{open:()=>null}),undefined)
  assert.match(message,/blocked/)
})
test('Evidence drills | a dependency error, unknown test or unexpected acceptance cannot pass',async()=>{
  for(const name of ['repeat','tamper','swap']){
    await assert.rejects(expectedRejection(name,async()=>{throw Error('Unavailable')}),/Unavailable/)
    await assert.rejects(expectedRejection(name,async()=>true),/Unexpected acceptance/)
  }
  await assert.rejects(expectedRejection('other',async()=>{}),/Unknown drill/)
})
test('Evidence drills | check the actual reason and preserve the valid card',async()=>{
  const before=structuredClone(card)
  try{
    for(const name of ['repeat','swap','tamper'])await diagnose(name,{card,pin:pins.review})
    await assert.rejects(diagnose('repeat',{card,pin:pins.hold}),/pin mismatch/i)
    assert.deepEqual(before,card)
  }finally{await globalThis.curve_bn128?.terminate()}
})
