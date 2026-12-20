// SPDX-License-Identifier: GPL-3.0-only
import { Identity } from '@semaphore-protocol/core'
import { loadArtifacts } from './artifacts.js'
import { exactFields,requireThat } from './policy.js'
import { mix,importBox,seal,unseal } from './field-mail.js'
import { DOMAIN,sessionId,badge,verifyOffer,enroll,makeRoster,checkRoster,myRoster,decide,makeLog,
  checkLog,acknowledge,finalize,verifyField } from './field.js'

const $=id=>document.getElementById(id)
const app=$('app')
const roles={guest:'参与者',host:'主持人',relay:'中转人',audit:'复核者'}
const steps={guest:['独立报名','核对名册','密封选择','确认收录','核对回执'],host:['开启场次','现场点验','接收整批','收齐确认','核验结果'],relay:['单独收件','随机转交'],audit:['载入回执','核验结果']}
let scenario='',role='',step=0,busy=false,offer,files,box,id,join,roster,p,own,envelope,batch,log,ack,final,summary
const pin=x=>`<code class="pin">${x}</code>`
const short=x=>x.slice(2,14).toUpperCase().match(/.{4}/g).join(' ')
const btn=(n,s,kind='primary')=>`<button class="${kind}" id="${n}">${s}</button>`
const pick=(n,s,many=false)=>`${btn(n+'-btn',s)}<input hidden id="${n}" type="file" accept=".json" aria-label="${s}" ${many?'multiple':''}>`
const tick=(name,label)=>`<label><input type="checkbox" id="${name}"><span>${label}</span></label>`
const row=(name,value)=>`<div class="row"><span>${name}</span><b>${value}</b></div>`
const title=(a,b)=>`<h2>${a}</h2><p>${b}</p>`
const take=(id,name,object)=>{ $(id).onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(object)],{type:'application/json'}))
  link.download='Canary-'+name+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2500)
}}
const help=s=>`<div class="hint">${s}</div>`
function tell(s,err=false){
  $('status').className=err?'error':'progress'
  $('status').textContent=s
}
async function act(fn,err='未通过核对。请检查文件类型、数量和场次，当前进度已保留。'){
  if(busy)return
  busy=true
  tell('正在本机验证，请保持此页打开…')
  $('panel').inert=true
  try{await fn();render()}
  catch{tell(err,true)}
  finally{busy=false;$('panel').inert=false}
}
function select(n,cb,err,count=1){
  $(n+'-btn').onclick=()=>$(n).click()
  $(n).onchange=()=>{
    const input=$(n),picked=[...input.files]
    input.value=''
    if(picked.length)act(async()=>{
      requireThat(picked.length===count&&picked.every(f=>f.size<=65536),'Wrong files')
      const items=await Promise.all(picked.map(async f=>JSON.parse(await f.text())))
      await cb(count===1?items[0]:items)
    },err)
  }
}
function requireTicks(names,...targets){
  const update=()=>{for(const b of targets)$(b).disabled=names.some(n=>!$(n).checked)}
  for(const n of names)$(n).onchange=update
  update()
}
function receipts(){
  const r=summary
  return title(r.review?'已达到人工复核门槛':'未达到人工复核门槛','测试域名 '+DOMAIN+'。结果只表示选择，不能据此定性网站。')+
    `<div class="count"><strong>${r.reports} / 5</strong><span>份举报 · ${r.passes} 份跳过</span></div>`+
    row('WATCH 资格证明','5 / 5')+row('新凭证报名','5 / 5')+row('回执确认证明','5 / 5')+
    row('证据 / Evidence',r.mode==='bench'?'自动演练 · Simulation':'现场场次 · Witness session')+
    help('已通过 20 份证明。凭证数无法证明人数。真人到场须另行见证。若选择一致，所有人的选择都会暴露。')+
    '<h4>最终回执 · 所有人应比对同一串字符</h4>'+pin(r.head)+'<details><summary>场次与名册指纹</summary>'+pin(r.session)+pin(r.pin)+'</details>'+
    btn('out','保存完整核验包')
}
function guest(){
  if(step===0)return title('创建自己的测试凭证','用自己的设备独立报名。主持人会看到你的报名承诺和签到码，报告不带签到码。')+
    help('自愿参加虚构域名演练。五人各交一份等长回件，跳过也会留下参与记录。中转人与主持人串通、旁观屏幕或小组推断可能暴露选择。仅限本次内部测试，另行同意后才能公开。')+
    tick('consent','我自愿参加，了解本场的五位参与者会看到去名后的选择和计数。我可以退出，整轮将停止。')+
    btn('enroll','在本机生成报名文件')
  if(step===1)return title('向主持人出示签到码','当面或视频读出这三组字符。把报名文件交给主持人，等待所有人拿到同一份名册。')+
    `<div class="bigcode">${badge(offer,join.member)}</div>`+btn('out','保存报名文件 · 交给主持人','alt')+pick('roster','载入主持人的名册')
  if(step===2)return title('私下作出选择','你是否在演练中收到了这个域名的认领链接？请先比对名册指纹，再停止共享屏幕。')+
    `<div class="domain">${DOMAIN}</div>`+pin(p.pin)+
    tick('agree','我的签到码已由主持人现场核对。我已与全组比对完整名册指纹并停止共享屏幕。每份凭证只能选择一次。')+
    `<div id="card" hidden class="hint"></div><div class="pair">`+
    `${btn('yes','我看到了，举报') }${btn('no','没有看到，跳过','alt')}</div>`
  if(step===3)return title('只交给独立中转人','每个人交回同样大小的密封文件。主持人只接收整批。请勿在群聊公开单个文件，也不要直接发给主持人。')+
    btn('out','保存密封回件 · 交给中转人','alt')+
    '<hr><p>等待主持人发回汇总，系统会核对五份选择和你的原始证明。</p>'+pick('log','载入五人汇总并核对收录')
  if(step===4&&!summary)return title('你的回件已收录','名册和五份选择核验通过。将确认文件交给主持人，等待最终核验包。')+
    pin(logHead)+btn('out','保存确认文件 · 交给主持人','alt')+pick('final','核对最终核验包')
  return receipts()
}
let logHead
function host(){
  if(step===0)return title('开启本场主持台','仅主持人可使用对应的本机 HOST-PRIVATE.json。请独立保存，绝不能发给参与者或中转人。')+
    help('主持人不参与选择。由一位参与者另开标签页担任中转人，避免你直接收取单人回件。')+pick('host','载入本机主持文件')
  if(step===1&&!roster)return title('收齐五份独立报名','确认所有人的场次码一致。请每个人在各自电脑上独立生成凭证，当面或视频出示签到码。请同时核验五位独立操作者。')+
    pick('joins','一次选取 5 份报名文件',true)
  if(step===1)return title('逐一核对签到码',offer.mode==='bench'?'自动演练。勾选仅测试流程，不能作为真人记录。':'请当面或视频请每位参与者读出自己的码，看到不同的人独立操作后再勾选。不要记录姓名、照片或联系方式。')+
    roster.joins.map((j,i)=>tick('code'+i,badge(offer,j.member))).join('')+
    btn('lock','锁定名册')+btn('back','重新选择报名文件','alt')
  if(step===2)return title('发给全组同一份名册','与所有人比对完整名册指纹。请中转人单独收齐五份密封回件，打乱后交给你。')+
    pin(p.pin)+btn('out','保存名册 · 发给全部参与者','alt')+pick('mix','载入中转人交来的整批文件')
  if(step===3)return title('等待五人独立确认','五份选择已核对。将同一份汇总交给五位参与者，请每位确认自己的回件已收录。')+
    pin(logHead)+btn('out','保存汇总 · 发给全部参与者','alt')+pick('acks','一次选取 5 份回执确认',true)
  return receipts()
}
function panel(){
  if(!role)return title('请选择本次演练的角色','主持人和参与者各用自己的电脑。一名参与者在第二个标签页兼任中转人。')+
    (offer?`<div class="choices">${Object.keys(roles).map((key,i)=>btn(key,roles[key]+'<small>'+['独立报名，私下选择','核对五人，查看结果','收齐五份，再打乱','独立核对完整回执'][i]+'</small>',i?'alt':'primary')).join('')}</div>`:
      pick('invite','载入本次邀请文件')+btn('audit','直接核对完整回执','alt'))+
    help('不需要钱包或真实资金。请用桌面版 Chrome 或 Edge 打开本机文件。关闭或刷新会丢失本页进度。请勿录屏或共享选择。')
  if(role==='host')return host()
  if(role==='guest')return guest()
  if(role==='relay')return !step?title('只收密封件，不接触明文','用第二个标签页操作。单独收齐五个人的密封回件，包括你自己的那一份。请勿转发单件、文件名或发送人信息。')+
    pick('mail','一次选取 5 份密封回件',true):
    title('已打乱五份回件','只把一个整批文件交给主持人。请勿提供原始回件或排列记录。确认全组收到最终回执后清理临时文件。')+btn('out','保存整批 · 交给主持人')
  return summary?receipts():title('独立核对完整回执','在本机核验 BSC 资格、独立报名、五份选择及五份回执确认。无需导入任何私密文件。')+pick('final','选择完整核验包')
}
function bind(){
  if(summary)return take('out','receipt',final)
  if(!role){
    for(const key of Object.keys(roles))if($(key))$(key).onclick=()=>{role=key;render()}
    if(!offer)select('invite',async x=>{await verifyOffer(x);offer=x})
    return
  }
  if(role==='guest'&&step===0){
    requireTicks(['consent'],'enroll')
    $('enroll').onclick=()=>act(async()=>{
      const fresh=new Identity(crypto.getRandomValues(new Uint8Array(32)))
      join=await enroll(fresh,offer,files)
      id=fresh;step=1
    })
  }
  if(role==='guest'&&step===1){
    take('out','join-'+badge(offer,join.member).replaceAll(' ',''),join)
    select('roster',async x=>{p=await myRoster(x,offer,id);roster=x;step=2},'名册缺少你的凭证，或有证明、场次不符。请全组暂停。')
  }
  if(role==='guest'&&step===2){
    requireTicks(['agree'],'yes','no')
    $('agree').addEventListener('change',()=>{
      if(!scenario)scenario=offer.mode==='bench'?'自动演练使用脚本输入，不代表真人选择。':
        '你的虚构群消息（仅显示在本机） · '+(crypto.getRandomValues(new Uint8Array(1))[0]%2
          ?'「领取活动开始了，请查看 claim-moonfin.example」'
          :'「社区答疑安排已发到 help.moonfin.example」')+'。请如实选择消息里有没有出现上方的认领域名。'
      $('card').textContent=scenario
      $('card').hidden=!$('agree').checked
    })
    for(const [button,choice] of [['yes','report'],['no','pass']])$(button).onclick=()=>act(async()=>{
      requireThat($('agree').checked&&scenario,'Check the roster first')
      const action=await decide(id,p,choice,files)
      envelope=await seal(offer.key,p.pin,action)
      scenario='';own=action;step=3
    })
  }
  if(role==='guest'&&step===3){
    take('out','sealed',envelope)
    select('log',async x=>{
      const confirmation=await acknowledge(id,p,own,x,files)
      logHead=(await checkLog(x)).head;ack=confirmation;step=4
    },'未找到你的原始回件或汇总不合法。不要确认，要求全组核对。')
  }
  if(role==='guest'&&step===4){
    take('out','confirmed',ack)
    select('final',verifyLast)
  }
  if(role==='relay'){
    if(step)return take('out','batch',batch)
    select('mail',async xs=>{batch=mix(xs);step=1},'需要五份不同的标准密封回件。混入、缺少、重复的文件都不能转交。',5)
  }
  if(role==='audit')select('final',verifyLast)
  if(role!=='host')return
  if(step===0)select('host',async data=>{
    exactFields(data,['format','session','pkcs8'])
    requireThat(data.format==='canary/host/1'&&data.session===sessionId(offer),'Wrong host')
    box=await importBox(offer.key,data.pkcs8);step=1
  },'主持文件和场次不匹配。请仅在自己的设备上选择本场 HOST-PRIVATE.json。')
  if(step===1&&!roster)select('joins',async xs=>{roster=await makeRoster(offer,xs)},'需要五份本轮的不同报名文件。重复或其他场次的文件已被拒绝。',5)
  else if(step===1){
    requireTicks(roster.joins.map((_,i)=>'code'+i),'lock')
    $('back').onclick=()=>{roster=null;render()}
    $('lock').onclick=()=>act(async()=>{p=await checkRoster(roster);step=2})
  }
  if(step===2){
    take('out','roster',roster)
    select('mix',async x=>{
      const entries=await unseal(box,p.pin,x)
      const next=await makeLog(roster,entries)
      logHead=(await checkLog(next)).head
      log=next;step=3
    },'整批未通过。请中转人检查五份不同的密封回件、场次和名册，不要索取单人明文。')
  }
  if(step===3){
    take('out','log',log)
    select('acks',async xs=>{await verifyLast(await finalize(log,xs))},'需要对同一份汇总的五个不同确认。请勿重复使用同一文件。',5)
  }
}
async function verifyLast(data){
  const r=await verifyField(data)
  requireThat((!offer||sessionId(offer)===r.session)&&(!logHead||logHead===r.head)&&
    (!ack||data.acks.some(a=>a.proof.nullifier===ack.proof.nullifier)),'Different receipt')
  summary=r;final=data;step=steps[role].length-1
  if(!offer)offer=final.log.roster.offer
}
function render(){
  const mode=offer?(offer.mode==='bench'?'自动演练 · 无真人记录':'现场场次 · 人数须见证'):'本机文件'
  app.innerHTML=`<header><img alt="" src="${window.CANARY_LOGO}"><b>Canary</b><span>离线核验</span><em>●　仅本机</em></header>
    <main><section class="intro"><div class="tag">BNB SMART CHAIN　/　WATCH</div>
    <h1>${role?roles[role]+'工作区':'五人独立试点'}</h1><p>五个链上席位，为一次匿名选择提供资格。<br>三份举报触发人工复核。</p></section>
    <div class="layout"><aside><div class="tag">${mode}</div>
    ${offer?`<h3>场次码</h3><code class="session">${short(sessionId(offer))}</code>
    <details><summary>完整场次指纹</summary>${pin(sessionId(offer))}</details>
    <div class="verified">✓　5 份链上席位资格证明</div>`:''}
    ${role?'<ol>'+steps[role].map((s,i)=>`<li class="${i===step?'now':i<step?'past':''}">${i<step?'✓':i+1}　${s}</li>`).join('')+'</ol>':
    '<p>原席位由一名测试者控制。每位参与者都要生成新凭证。本场不转移 WATCH，不能证明个人持币或独立身份。</p>'}
    </aside><article id="panel">${role&&step===0&&!box&&!id?btn('return','‹　重新选角色','return'):''}${panel()}</article></div><div id="status" role="status"></div>
    <footer>虚构案例 · 不上链 · 不自动对外发送 <button id="licenses">查看开源许可</button></footer></main>`
  if($('return'))$('return').onclick=()=>{role='';render()}
  bind()
}
window.addEventListener('beforeunload',e=>{
  if(!summary&&(id||box)){e.preventDefault();e.returnValue=''}
})
async function start(){
  app.textContent='正在本机核对文件和链上席位证明…'
  files=await loadArtifacts(async n=>Uint8Array.from(atob(window.CANARY_PROVING[n.split('.').at(-1)]),c=>c.charCodeAt(0)))
  if(window.CANARY_INVITE){await verifyOffer(window.CANARY_INVITE);offer=window.CANARY_INVITE}
  render()
}
start().catch(()=>{app.textContent='本地校验未通过。请用桌面 Chrome 或 Edge 打开未经修改的 Canary.html。'})
