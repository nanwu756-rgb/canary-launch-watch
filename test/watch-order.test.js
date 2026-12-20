import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quote, requestOnce, mountDesk } from '../scripts/watch-order.js'

// Deliberately inert transport. No wallet, signer or network. Does not sign.
const from='0x'+'12'.repeat(20)
const plan={chainId:97,value:'0x0',data:'0xabcd'}
const stub=()=>{
  const trace=[]
  const data={eth_chainId:'0x61',eth_accounts:[from],eth_requestAccounts:[from],eth_gasPrice:'0x64',
    eth_getBalance:'0xffffffffffff',eth_estimateGas:'0x100000',eth_sendTransaction:'inert'}
  const provider={request:async r=>{trace.push(r);assert(Object.hasOwn(data,r.method));return data[r.method]}}
  return {trace,data,provider}
}
test('Operator | preparation refuses a wrong chain before account access',async()=>{
  const m=stub();m.data.eth_chainId='0x38'
  await assert.rejects(quote(m.provider,plan),/BSC testnet/)
  assert.deepEqual(m.trace,[{method:'eth_chainId'}])
})
test('Operator | refuses a payment, a recipient, or insufficient test gas',async()=>{
  const m=stub()
  for(const edit of [{to:from},{value:'0x1'},{chainId:56}])
    await assert.rejects(quote(m.provider,{...plan,...edit}),/Invalid deployment/)
  assert.equal(m.trace.length,0)
  m.data.eth_getBalance='0x0'
  await assert.rejects(quote(m.provider,plan),/Not enough/)
  assert(!m.trace.some(r=>r.method==='eth_sendTransaction'))
})
test('Operator | wrong text, expired quote, account and chain changes never reach the request',async()=>{
  const m=stub(),q=await quote(m.provider,plan)
  await assert.rejects(requestOnce(q,'wrong'),/Confirm/)
  await assert.rejects(requestOnce({...q,expires:1},'WATCH 97'),/Confirm/)
  m.data.eth_accounts=['0x'+'ab'.repeat(20)]
  await assert.rejects(requestOnce(q,'WATCH 97'),/changed/)
  const fresh=await quote(m.provider,plan)
  m.data.eth_accounts=[from];m.data.eth_chainId='0x38'
  await assert.rejects(requestOnce(fresh,'WATCH 97'),/BSC testnet/)
  assert(!m.trace.some(r=>r.method==='eth_sendTransaction'))
})
test('Operator | inert transport receives exactly one zero-value chain 97 creation request',async()=>{
  const m=stub(),q=await quote(m.provider,plan)
  assert.equal(await requestOnce(q,'WATCH 97'),'inert')
  await assert.rejects(requestOnce(q,'WATCH 97'),/Confirm/)
  assert.deepEqual(m.trace.filter(x=>x.method==='eth_sendTransaction'),[
    {method:'eth_sendTransaction',params:[{from,chainId:'0x61',data:plan.data,value:'0x0',gas:'0x133334',gasPrice:'0x64'}]}
  ])
})

const hash='0x'+'ab'.repeat(32)
const deskPlan={...plan,creationHash:'0x'+'fe'.repeat(32)}
const key='canary.request.'+deskPlan.creationHash
function desk({recorded=null,initial=null,states=[],postOk=true}={}){
  const m=stub(),trace=[]
  const elements={connect:{disabled:true},approval:{hidden:true},confirm:{value:''},submit:{disabled:true},status:{}}
  const data=new Map(initial?[[key,initial]]:[])
  const options={
    plan:deskPlan,path:'/test',name:'fixture',recorded,
    storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    getProvider:()=>m.provider,
    document:{getElementById:id=>elements[id]},
    wait:async ms=>assert.equal(ms,3000),
    fetch:async(url,opts)=>{
      trace.push({url,opts})
      if(url==='/test/receipt')return {ok:postOk}
      assert.equal(url,'/test/status')
      return {ok:true,json:async()=>({state:states.shift()||'verified',token:'synthetic'})}
    }
  }
  const ready=mountDesk(options)
  async function enter(){
    assert.equal(elements.connect.disabled,false)
    await elements.connect.onclick()
    assert.equal(elements.approval.hidden,false)
    assert.equal(elements.confirm.value,'')
    elements.confirm.value='WATCH 97'
    elements.confirm.oninput()
    assert.equal(elements.submit.disabled,false)
  }
  return {m,trace,e:elements,ready,enter,marker:()=>data.get(key),storage:options.storage}
}
function sendResult(m,send){
  const original=m.provider.request
  m.provider.request=async r=>{
    const result=await original(r)
    return r.method==='eth_sendTransaction'?send():result
  }
}
function retryable(d){
  assert.equal(d.marker(),undefined)
  assert.equal(d.e.connect.disabled,false)
  assert.equal(d.e.confirm.value,'')
  assert.equal(d.e.approval.hidden,true)
  assert.equal(d.e.submit.disabled,true)
}

test('Desk | a failed account or chain recheck permits only a fresh quote',async()=>{
  const d=desk()
  await d.enter()
  d.m.data.eth_accounts=[]
  await d.e.submit.onclick()
  retryable(d)
  d.m.data.eth_accounts=[from]
  await d.enter()
  d.m.data.eth_chainId='0x38'
  await d.e.submit.onclick()
  retryable(d)
  assert.equal(d.m.trace.some(r=>r.method==='eth_sendTransaction'),false)
  assert.deepEqual(d.trace,[])
})

test('Desk | equivalent address casing passes, 4001 resets confirmation and permits a fresh quote',async()=>{
  const d=desk()
  d.m.data.eth_requestAccounts=['0x'+'Aa'.repeat(20)]
  d.m.data.eth_accounts=['0x'+'aa'.repeat(20)]
  let n=0
  sendResult(d.m,()=>{
    assert.match(d.marker(),/^Pending or unknown /)
    if(++n===1)throw Object.assign(Error('rejected'),{code:4001})
    return hash
  })
  await d.enter()
  await d.e.submit.onclick()
  retryable(d)
  assert.equal(n,1)
  await d.enter()
  await d.e.submit.onclick()
  assert.equal(n,2)
  assert.equal(d.marker(),hash)
  assert.equal(d.trace.filter(r=>r.url==='/test/receipt').length,1)
})

test('Desk | unknown, disconnected or malformed responses remain locked even after refresh',async()=>{
  for(const result of [
    ()=>{throw Error('timeout')},
    ()=>{throw Object.assign(Error('disconnected'),{code:4900})},
    ()=>null,()=>42,()=>'0x'+'00'.repeat(32)
  ]){
    const d=desk()
    sendResult(d.m,result)
    await d.enter()
    await d.e.submit.onclick()
    assert.match(d.marker(),/^Pending or unknown /)
    assert.equal(d.e.connect.disabled,true)
    await d.e.submit.onclick()
    assert.equal(d.m.trace.filter(r=>r.method==='eth_sendTransaction').length,1)
    const refreshed=desk({initial:d.marker()})
    await refreshed.ready
    assert.equal(refreshed.e.connect.disabled,true)
    assert.equal(refreshed.e.connect.onclick,undefined)
    assert.deepEqual(refreshed.m.trace,[])
    assert.deepEqual(refreshed.trace,[])
  }
})

test('Desk | explicit rejection cannot erase a different tab’s marker',async()=>{
  const d=desk()
  sendResult(d.m,()=>{
    d.storage.setItem(key,hash)
    throw Object.assign(Error('rejected'),{code:4001})
  })
  await d.enter()
  await d.e.submit.onclick()
  assert.equal(d.marker(),hash)
  assert.equal(d.e.connect.disabled,true)
})

test('Desk | a second click cannot dispatch while preflight is awaiting the provider',async()=>{
  const d=desk()
  d.m.data.eth_sendTransaction=hash
  await d.enter()
  await Promise.all([d.e.submit.onclick(),d.e.submit.onclick()])
  assert.equal(d.m.trace.filter(r=>r.method==='eth_sendTransaction').length,1)
  assert.equal(d.trace.filter(r=>r.url==='/test/receipt').length,1)
})

test('Desk | a status refresh resumes read-only checks beyond the former polling window',async()=>{
  for(const saved of [{initial:hash},{recorded:hash}]){
    const d=desk({...saved,states:Array(165).fill('checking')})
    await d.ready
    assert.equal(d.trace.length,166)
    assert.ok(d.trace.every(r=>r.url==='/test/status'&&!r.opts.method))
    assert.deepEqual(d.m.trace,[])
    assert.equal(d.e.connect.disabled,true)
    assert.match(d.e.status.textContent,/synthetic/)
    assert.ok(d.e.status.textContent.includes(hash))
  }
})

test('Desk | a dropped receipt or unsuccessful check keeps the hash and offers a read-only retry',async()=>{
  for(const postOk of [false,true]){
    const d=desk({postOk,states:['unconfirmed']})
    d.m.data.eth_sendTransaction=hash
    await d.enter()
    await d.e.submit.onclick()
    assert.equal(d.marker(),hash)
    assert.equal(d.e.connect.disabled,true)
    assert.ok(d.e.status.textContent.includes('npm run watch -- activate fixture '+hash))
    assert.deepEqual(d.trace.filter(r=>r.url==='/test/receipt'),[{url:'/test/receipt',opts:{
      method:'POST',body:hash,credentials:'omit',headers:{'Content-Type':'text/plain'}
    }}])
  }
})

test('Desk | a competing request during preflight prevents dispatch and survives intact',async()=>{
  const d=desk()
  await d.enter()
  const original=d.m.provider.request
  d.m.provider.request=async r=>{
    const result=await original(r)
    if(r.method==='eth_chainId')d.storage.setItem(key,'Pending or unknown in another tab')
    return result
  }
  await d.e.submit.onclick()
  assert.equal(d.e.connect.disabled,true)
  assert.equal(d.marker(),'Pending or unknown in another tab')
  assert.ok(!d.m.trace.some(r=>r.method==='eth_sendTransaction'))
})

test('Desk | expiry during provider checks does not leave a pending request',async t=>{
  const d=desk()
  const clock=t.mock.method(Date,'now',()=>1)
  await d.enter()
  const original=d.m.provider.request
  d.m.provider.request=async r=>{
    const result=await original(r)
    if(r.method==='eth_accounts')clock.mock.mockImplementation(()=>120002)
    return result
  }
  await d.e.submit.onclick()
  retryable(d)
  assert.ok(!d.m.trace.some(r=>r.method==='eth_sendTransaction'))
})
