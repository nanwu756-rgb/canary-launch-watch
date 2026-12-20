// Explicit operator action only. This module never looks up a provider itself.
const need=(ok,why)=>{if(!ok)throw Error(why)}
const hex=n=>'0x'+n.toString(16)
async function chain(provider){
  need(await provider.request({method:'eth_chainId'})==='0x61','Select BSC testnet (97) in the test wallet.')
}
export async function quote(provider,plan){
  need(provider&&typeof provider.request==='function','A dedicated test provider is required.')
  need(plan.chainId===97&&plan.value==='0x0'&&!plan.to&&/^0x[0-9a-f]+$/.test(plan.data),'Invalid deployment')
  await chain(provider)
  const [from]=await provider.request({method:'eth_requestAccounts'})
  need(/^0x[0-9a-fA-F]{40}$/.test(from)&&BigInt(from)>0n,'Select a test address.')
  await chain(provider)
  const tx={from,data:plan.data,chainId:'0x61',value:'0x0'}
  const gas=BigInt(await provider.request({method:'eth_estimateGas',params:[tx]}))
  const price=BigInt(await provider.request({method:'eth_gasPrice'}))
  need(gas>0n&&price>0n,'No current gas quote')
  const limit=(gas*12n+9n)/10n
  const balance=BigInt(await provider.request({method:'eth_getBalance',params:[from,'latest']}))
  need(balance>=limit*price,'Not enough test gas. Only use testnet tBNB.')
  return Object.freeze({provider,tx:Object.freeze({...tx,gas:hex(limit),gasPrice:hex(price)}),
    maximumWei:limit*price,gas,expires:Date.now()+120000})
}
const used=new WeakSet()
export async function requestOnce(q,confirmText,beforeRequest=()=>{}){
  need(confirmText==='WATCH 97'&&Date.now()<q.expires&&!used.has(q),'Confirm the current quote once only.')
  used.add(q)
  const {provider,tx}=q
  const [from]=await provider.request({method:'eth_accounts'})
  need(/^0x[0-9a-fA-F]{40}$/.test(from)&&from.toLowerCase()===tx.from.toLowerCase(),'Test address changed.')
  await chain(provider)
  need(Date.now()<q.expires,'Quote expired.')
  // This hook must be synchronous. Persist the guard only after all preflight
  // requests succeed, with no other await before handing control to the provider.
  beforeRequest()
  return provider.request({method:'eth_sendTransaction',params:[{...tx}]})
}

const validHash=tx=>typeof tx==='string'&&/^0x[a-fA-F0-9]{64}$/.test(tx)&&BigInt(tx)!==0n

// Only the first successful response posts the hash. Reloads exclusively read
// the loopback status. The server owns the retry budget and terminal state.
async function followActivation({path,name,fetch,wait},status,tx,post){
  const update=text=>{status.textContent='交易哈希 '+tx+'\n请勿重复发送。'+text}
  const manual='\n保留哈希。待交易最终确认后，可在项目目录只读复核\nnpm run watch -- activate '+name+' '+tx
  update('正在等待测试网确认。')
  try{
    if(post){
      const r=await fetch(path+'/receipt',{method:'POST',body:tx,credentials:'omit',headers:{'Content-Type':'text/plain'}})
      if(!r.ok)throw Error()
    }
    for(;;){
      const check=await fetch(path+'/status',{cache:'no-store',credentials:'omit'})
      if(!check.ok)throw Error()
      const report=await check.json()
      if(report.state==='verified'){
        update('两家节点已验证部署、代码和持仓。合约 '+report.token)
        return
      }
      if(report.state!=='checking'){
        update('尚未核验完成。'+manual)
        return
      }
      await wait(3000)
    }
  }catch{update('本机自动核验暂不可用。'+manual)}
}

// The desk supplies its own DOM, storage and provider lookup. The latter is
// invoked only after an explicit click on a new, unsubmitted plan.
export function mountDesk(options){
  const {document,storage,getProvider,plan,recorded}=options
  const byId=id=>document.getElementById(id)
  const status=byId('status'),open=byId('connect'),confirm=byId('confirm'),send=byId('submit')
  const key='canary.request.'+plan.creationHash
  let q
  function locked(){
    const previous=recorded||storage.getItem(key)
    if(!previous)return false
    open.disabled=true
    send.disabled=true
    byId('approval').hidden=true
    if(validHash(previous))return followActivation(options,status,previous,false)
    status.textContent='已有待确认或结果未知的部署请求。请核对测试钱包中的状态，请勿重复发送。'
    return true
  }
  function reset(message){
    q=undefined
    confirm.value=''
    send.disabled=true
    byId('approval').hidden=true
    if(locked())return
    open.disabled=false
    status.textContent=message
  }
  const previous=locked()
  if(previous)return previous
  open.disabled=false
  confirm.oninput=()=>{send.disabled=!q||confirm.value!=='WATCH 97'||Boolean(storage.getItem(key))}
  open.onclick=async()=>{
    if(open.disabled||locked())return
    open.disabled=true
    try{
      const provider=getProvider()
      if(!provider)throw Error('没有检测到钱包扩展，请在安装专用测试钱包的浏览器中打开本机链接。')
      q=await quote(provider,plan)
      if(locked())return
      status.textContent='专用测试地址 '+q.tx.from+'\n预估燃气 '+q.gas+' · 上限 '+BigInt(q.tx.gas)+'\n当前燃气单价 '+BigInt(q.tx.gasPrice)+' wei\n按此报价的最高燃气费 '+Number(q.maximumWei)/1e18+' tBNB · 两分钟内有效'
      byId('approval').hidden=false
    }catch(e){reset(e.message)}
  }
  send.onclick=async()=>{
    if(send.disabled||confirm.value!=='WATCH 97'||!q||locked())return
    const current=q
    q=undefined
    send.disabled=true
    byId('approval').hidden=true
    let guard,tx
    try{
      tx=await requestOnce(current,confirm.value,()=>{
        need(!storage.getItem(key),'已有请求，请勿重复发送。')
        const pending='Pending or unknown '+crypto.randomUUID()
        storage.setItem(key,pending)
        guard=pending
      })
    }catch(e){
      if(!guard||e?.code===4001){
        // Never clear another tab's marker, even on an explicit rejection.
        if(guard&&storage.getItem(key)===guard)storage.removeItem(key)
        reset((guard?'钱包已明确拒绝本次请求。':'预检未通过。')+'请重新估算并确认。 '+(e?.message||''))
      }else{
        status.textContent='请求结果未知，请在测试钱包中核对。请勿重复发送。'
      }
      return
    }
    if(!validHash(tx)){
      status.textContent='未收到有效的交易哈希。请在测试钱包中核对，请勿重复发送。'
      return
    }
    tx=tx.toLowerCase()
    // Keep the hash visible and deliver it even if browser storage filled up.
    try{if(storage.getItem(key)===guard)storage.setItem(key,tx)}catch{}
    return followActivation(options,status,tx,true)
  }
}
