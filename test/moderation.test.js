import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import board from '../docs/example/five-seats.json' with {type:'json'}
import receipt from '../docs/example/five-receipt.json' with {type:'json'}
import { auditRoom,head } from '../src/room-policy.js'
import { currentCase,decide,warning,reviewItems,moderatorURL,parseRoom } from '../src/moderation.js'
import { HOSTS } from '../src/policy.js'
let result,caution
const done={channels:true,team:true}
const host=HOSTS[0]
before(async()=>{
  result=await auditRoom(board,receipt)
  caution=decide(board,result,host,'caution',done)
})
after(()=>globalThis.curve_bn128?.terminate())
test('Moderator | only the verified threshold domain is actionable',()=>{
  assert.deepEqual(reviewItems(board,result).filter(i=>i.ready).map(i=>i.host),[host])
  for(const other of [HOSTS[1],HOSTS[2],'not-in-list.example'])
    assert.throws(()=>decide(board,result,other,'close',done))
  assert.throws(()=>decide(board,{...result,counts:{...result.counts,[host]:5}},host,'caution',done))
  assert.throws(()=>decide(board,result,host,'__proto__',done))
})
test('Moderator | both manual checks are required for a draft or closure',()=>{
  for(const action of ['close','caution']){
    for(const field of Object.keys(done))assert.throws(()=>decide(board,result,host,action,{...done,[field]:false}))
    assert.throws(()=>decide(board,result,host,action,{...done,team:1}))
  }
  const hold=decide(board,result,host,'hold',{channels:false,team:false})
  assert.throws(()=>warning(hold,'en'))
})
test('Moderator | no reporter data or clickable domain in either plain text draft',()=>{
  for(const lang of ['zh','en']){
    const text=warning(caution,lang)
    assert.match(text,/claim-moonfin\[\.\]example/)
    assert.doesNotMatch(text,/https?:|claim-moonfin\.example|[0-9]|nullifier|0x/)
    assert(!JSON.stringify(caution).includes(board.records[0].proof.nullifier))
  }
})
test('Moderator | a decision expires on a changed prefix or additional evidence for this domain',()=>{
  assert.deepEqual(currentCase(board,result,host,caution),caution)
  assert.equal(currentCase(board,result,host,{...caution,anchor:{...receipt,head:board.pin}}),null)
  // Structural test doubles only. The UI authenticates new entries before calling these functions.
  for(const next of [host,HOSTS[1]]){
    const records=[...board.records,{host:next}]
    const expanded={...board,records,head:head(board.pin,records)}
    const summary={anchor:{pin:board.pin,size:4,head:expanded.head},counts:{...result.counts,[next]:result.counts[next]+1}}
    const entry=currentCase(expanded,summary,host,caution)
    if(next===host)assert.equal(entry,null)
    else assert.deepEqual(entry,caution)
  }
})
test('Moderator | link carries the room and checkpoint only, never a bearer invitation',()=>{
  const fragment=new URL(moderatorURL(board),'http://localhost').hash
  assert.deepEqual(parseRoom(fragment),{id:board.meta.roomId,anchor:receipt})
  assert.throws(()=>parseRoom(fragment+'/extra'))
  assert.throws(()=>parseRoom(fragment.replace('/3/','/999/')))
})
