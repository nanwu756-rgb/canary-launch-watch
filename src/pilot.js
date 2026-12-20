import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import './room.css'
import './pilot.css'
import {createElement,ArrowUpRight,Download,FolderOpen,ShieldCheck,Fingerprint,Layers,
  ScanLine,Radio,ShieldAlert,Check,LockKeyhole,Users,X,FileCheck2} from 'lucide'
import { getBytes } from 'ethers'
import { HOSTS, requireThat, exactFields } from './policy.js'
import { LIVE_WATCH } from './watch.js'
import batch from '../docs/example/watch-batch.json'
import board from '../docs/example/watch-board.json'
import receipt from '../docs/example/watch-receipt.json'
import { pilot,checkpoint,chain,anchor as bscAnchor } from './bsc-example.js'
import probe from '../docs/watch-probe.json'

const $=id=>document.getElementById(id)
const icon=(i,n=17)=>createElement(i,{width:n,height:n,'aria-hidden':'true','stroke-width':1.9}).outerHTML
const button=(key,label,cls='outline')=>`<button data-key="${key}" class="${cls}">${label}</button>`
const short=x=>x.slice(0,9)+'…'+x.slice(-5)
const showcase=import.meta.env.MODE==='showcase'
const modal=$('modal')
const sample={batch,board}
let bundle,result,worker,member,notice='',pending=false,rejected=false,sent=new Map()
const ownPin=pin=>'canary.watch.receipt.'+pin
const file=(name,value)=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}))
  a.download='canary-watch-'+name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function show(title,body){
  modal.innerHTML=`<div class="heading"><h2 id="dialogTitle">${title}</h2>${button('close',icon(X,22),'close')}</div>${body}`
  modal.querySelector('button').setAttribute('aria-label','Close')
  modal.showModal()
}
function reset(){
  worker?.terminate()
  worker=new Worker(new URL('./room-worker.js',import.meta.url),{type:'module'})
  member=null
}
function run(payload){
  return new Promise((resolve,reject)=>{
    worker.onmessage=({data})=>data.ok?resolve(data.value):reject(Error(data.error))
    worker.onerror=()=>reject(Error('Worker unavailable'))
    worker.postMessage(payload)
  })
}
async function json(file,size){
  requireThat(file&&file.size<=size,'Wrong file')
  return JSON.parse(await file.text())
}
function apply(next,summary){
  if(bundle?.board.pin!==next.board.pin){reset();sent.clear()}
  bundle=next
  result=summary
  sessionStorage.setItem(ownPin(next.board.pin),JSON.stringify(summary.anchor))
}
async function load(next,anchor){
  const saved=JSON.parse(sessionStorage.getItem(ownPin(next.board.pin))||'null')
  const summary=await run({op:'watch',bundle:next,anchor:saved||anchor})
  if(saved&&anchor)await run({op:'watch',bundle:next,anchor})
  apply(next,summary)
}
function render(){
  const {meta,pin,records}=bundle.board
  const {members,ledger}=meta
  const fixture=pin===board.pin,live=meta.mode===LIVE_WATCH
  const proven=!!result.storage
  const deployed=proven&&result.anchor.head===checkpoint.head
  $('moderate').href=deployed?'/moderator.html#bsc':fixture?'/moderator.html#watch':'/moderator.html#load'
  const own=[...sent.values()].filter(r=>records.some(x=>x.host===r.host&&x.proof.nullifier===r.proof.nullifier))
  const domain=HOSTS.reduce((a,b)=>result.counts[b]>result.counts[a]?b:a)
  const total=result.counts[domain]
  $('app').innerHTML=`<section class="room-head">
    <div><div class="eyebrow">${icon(Radio)} ${proven?'BSC TESTNET · 97 · STATE PROOF CHECKED':live?'IMPORTED CHAIN CLAIM':'LOCAL EVM · TEST ASSET'}</div>
    <h1>${showcase?'WATCH pilot':'Holder pilot'}</h1></div>
    <div class="inline">${showcase?'<a class="text" href="/signal.html">Try a private round ↗</a>':deployed?'<a class="text" href="/pilot.html">Local rehearsal</a>':'<a class="text" href="/pilot.html#bsc">BSC pilot ↗</a>'}${showcase?'':button('how','How to join '+icon(ArrowUpRight),'text')+button('load',icon(FolderOpen)+' Load pilot')}</div>
    </section>
    <section class="pilot-banner">
      <div><span class="pilot-tag">${icon(Layers)} WATCH · Round ${meta.roomId.slice(2,8).toUpperCase()}</span>
      <h2>${members.length} seats, one token each.</h2>
      <p>${proven?'Five contract seats hold WATCH on BSC testnet. One operator controls all five. The reports are fictional and stay offchain.':live?'Imported testnet data. Check deployment independently with the CLI before reporting.':
        fixture?'Five disposable credentials. Two BSC testnet nodes ran the constructor in a read-only simulation. No tokens were issued onchain.':
        'Local rehearsal. Compare the policy pin with other participants before loading your seat. This run has no onchain deployment.'}</p>
      ${button('evidence',icon(ScanLine)+' Inspect deployment evidence','text')}</div>
    </section>
    <div id="status" role="status"></div>
    <section class="grid">
      <article class="card">
        <div class="eyebrow">${icon(Users)} PUBLIC ALLOCATION</div>
        <div class="heading"><h2>Contract seats</h2><span class="badge">${icon(ShieldCheck)} ${members.length} proofs</span></div>
        <p>Each contract holds one test token. Its controller proved knowledge of a unique credential.</p>
        <div class="allocation">${ledger.holders.map((x,i)=>`<div><span class="index">0${i+1}</span><code>${short(x)}</code><strong>1 WATCH</strong></div>`).join('')}</div>
        <div class="inline">${button('roster','Inspect seat data '+icon(ArrowUpRight,14),'text')}
          ${button('tamper','Test a false balance','text')}</div>
      </article>
      <article class="card">
        <div class="eyebrow">${icon(Fingerprint)} ANONYMOUS REPORTS</div>
        <div class="heading"><h2>Shared sightings</h2><span class="badge" id="count">${result.verified} verified</span></div>
        <div class="watch-total"><strong>${domain}</strong><span>${total} / ${members.length}</span></div>
        <div class="trail">${members.map((_,i)=>`<i class="${i<total?'on':''}"></i>`).join('')}</div>
        <p>${total>=3?'Review requested. Harm is unconfirmed.':'Three distinct passes trigger human review.'}</p>
        ${total===members.length?'<div class="alert">All passes reported. Participation is public.</div>':''}
        ${sent.size?`<div class="box">${own.length} of ${sent.size} saved reports included.</div>`:''}
        <div class="proof-actions">${button('check',icon(ShieldCheck)+' Recheck proofs','primary wide')}</div>
        <div class="proof-actions">${button('receipt',icon(FileCheck2)+' Save receipt')}${button('export',icon(Download)+' Export pilot')}</div>
        <div class="key"><span>Policy pin</span><code>${short(pin)}</code>${button('details','View','text')}</div>
        ${deployed?`<div class="proof-actions">${button('replay','Replay 5 attempts')}<a class="outline watch-inbox" href="/moderator.html#bsc">Review case ${icon(ArrowUpRight,15)}</a></div>`:fixture?`<div class="note">${icon(LockKeyhole)} The sample secrets were discarded. Load a fresh pilot to report.</div>`:
        `<div class="proof-actions">${member?button('send','Save report file'):button('seat','Open private seat')}${button('collect','Import reports')}</div>`}
      </article>
    </section>
    <div class="banner"><span>Independent Canary credential · OpenFour reference via MORE · Test use only</span>${showcase?'<a class="text" href="/signal.html">Launch signal ↗</a>':deployed?'<a class="text" href="/pilot.html">View original simulation</a>':button('sample','Reload example','text')}</div>
    ${showcase?'':`<input id="pilot-file" aria-label="Load pilot" hidden type="file" accept=".json">
    <input id="seat-file" aria-label="Open private seat" hidden type="file" accept=".json">
    <input id="report-files" aria-label="Import reports" hidden multiple type="file" accept=".json">`}`
  if(notice){
    $('status').className=rejected?'alert':'success'
    $('status').textContent=notice
  }
  if(showcase)return
  $('pilot-file').onchange=e=>act(async()=>{
    const next=await json(e.target.files[0],131072)
    await load(next)
    return result.storage?'WATCH balances and controllers verified at the saved testnet checkpoint.':'Enrollment and report proofs checked. Confirm the deployment separately.'
  })
  $('seat-file').onchange=e=>act(async()=>{
    const secret=await json(e.target.files[0],1024)
    exactFields(secret,['round','seed'])
    requireThat(secret.round===meta.roomId&&/^0x[a-f0-9]{64}$/.test(secret.seed),'Wrong seat')
    reset()
    const id=await run({op:'identity',seed:getBytes(secret.seed)})
    if(!members.includes(id)){reset();throw Error('Wrong seat')}
    member=id
    return 'Seat recognized on this device. The private file stays in this tab.'
  })
  $('report-files').onchange=e=>act(async()=>{
    const files=[...e.target.files]
    requireThat(files.length&&files.length<=24,'Invalid batch')
    const order=files.map(f=>[crypto.randomUUID(),f]).sort((a,b)=>a[0].localeCompare(b[0]))
    const records=await Promise.all(order.map(([,f])=>json(f,8192).catch(()=>null)))
    const r=await run({op:'batch',bundle,anchor:result.anchor,records})
    apply(r.next,r.result)
    return r.accepted+' accepted · '+r.duplicates+' repeated · '+r.invalid+' invalid. Export the updated pilot before closing.'
  })
}
async function act(fn){
  if(pending)return
  pending=true
  $('app').inert=true
  $('toast').textContent='Checking locally…'
  $('toast').className='show'
  rejected=false
  try {notice=await fn()||''}
  catch(err){
    rejected=true
    notice=err.message==='History conflict with saved receipt'?'History conflict. The earlier verified log has been kept.':
      'Rejected. Check the round, roster, credential and proofs.'
  }finally{
    $('app').inert=false;pending=false;$('toast').className=''
    if(bundle)render()
    else $('app').textContent='Proof check failed. Rebuild the local app and reload.'
  }
}
function privacy(){
  show('What stays private?',`<p>The log shows the roster, domain, proofs and a per-domain duplicate identifier. File delivery can reveal timing. It does not identify the reporting seat. Network metadata, file transfers and small groups can expose participants.</p>
    <p>A deployment makes the deployer, credential commitments and enrollment proofs public. No personal wallet is required to hold a credential. One operator can control all seats. This is a test of distinct passes, not a count of people.</p>
    <p>Never upload or share a PRIVATE file. Reload to remove an open credential from the worker. Save a receipt independently to check for history changes.</p>`)
}
$('privacy').onclick=$('help').onclick=privacy
document.addEventListener('click',e=>{
  const key=e.target.closest('[data-key]')?.dataset.key
  if(!key||pending||!bundle)return
  const {meta,pin}=bundle.board,{ledger}=meta
  if(key==='close')return modal.close()
  if(key==='load')return $('pilot-file').click()
  if(key==='seat')return $('seat-file').click()
  if(key==='collect')return $('report-files').click()
  if(key==='receipt')return file('receipt',result.anchor)
  if(key==='export')return file('pilot',bundle)
  if(key==='sample')return act(()=>load(sample,receipt))
  if(key==='replay'&&result.storage)return act(async()=>{
    const recheck=await run({op:'replayBsc'})
    return 'Replayed from zero · '+recheck.accepted+' accepted · '+recheck.duplicates+' duplicate blocked · '+recheck.invalid+' edited domain blocked. Receipt matches.'
  })
  if(key==='check')return act(async()=>{
    await load(bundle,result.anchor)
    if(result.storage)return 'Verified offline · 5 balances · 5 controller commitments · 5 enrollment proofs · '+result.verified+' reports. Receipt matches.'
    return meta.members.length+' enrollment proofs and '+result.verified+' reports verified. Receipt matches.'
  })
  if(key==='tamper')return act(async()=>{
    const wrong=structuredClone(bundle)
    wrong.board.meta.ledger.balances[0]=0
    try{await run({op:'watch',bundle:wrong})}
    catch(err){if(err.message==='Invalid WATCH allocation')return 'False balance rejected. A seat with zero WATCH cannot enter this roster.';throw err}
    throw Error('Mismatch')
  })
  if(key==='roster')return show('Public seat data',`<p>${result.storage?'Seat contracts and controllers verified against the pinned BSC testnet state root.':meta.mode===LIVE_WATCH?'Imported addresses, pending independent chain checks.':'Local EVM addresses. No deployment claimed.'}</p>
    <dl>${meta.members.map((m,i)=>`<dt>Seat ${i+1} · 1 WATCH</dt><dd>${ledger.holders[i]}<br>Controller · ${m}</dd>`).join('')}</dl>`)
  if(key==='details')return show('Verify the same round',`<dl><dt>Policy pin</dt><dd>${pin}</dd><dt>Log head</dt><dd>${result.anchor.head}</dd></dl>
    <p>Compare the pin with other participants. Keep a receipt separately. A new tab has no record of earlier versions.</p>
    ${HOSTS.map(h=>`<div class="stat">${h}<strong>${result.counts[h]}</strong></div>`).join('')}`)
  if(key==='how')return show('Join a pilot',`<p>Use the project’s WATCH guide. The organizer prepares a round. Participants can create their own private credential and return only their enrollment file.</p>
    <p>Load the organizer’s pilot file and check its pin. Confirm any chain claim with the CLI. Then open your private seat here and save a report file. Send only that report using a channel that protects your identity.</p>
    <p>The organizer imports reports and exports a new pilot file. Reload it here to check inclusion. Save receipts before closing this tab.</p>`)
  if(key==='evidence'){
    if(result.storage){
      const stats=result.storage
      return show('Deployment evidence',`<div class="eyebrow">${icon(Layers)} BSC TESTNET · CHAIN 97</div>
      <h3>Five tokens issued in one transaction</h3>
      <p>At block ${ledger.height}, WATCH checked the MORE OpenFour fork and minted one locked token per contract seat.</p>
      <div class="results"><strong>${icon(Check)} 5 balances and 5 controllers verified</strong>
      <p>Saved state proof at block ${stats.height} · ${stats.accounts} accounts · ${stats.slots} storage slots. This browser checks the pinned root offline.</p></div>
      <dl><dt>WATCH contract</dt><dd>${ledger.token}</dd>
      <dt>Deployment · ${chain.feeTBNB} tBNB gas</dt><dd>${ledger.tx}</dd>
      <dt>Pinned state root</dt><dd>${bscAnchor.stateRoot}</dd></dl>
      <p>Two nodes agreed on the checkpoint. The browser does not verify consensus or fetch live balances. WATCH gives no rights to the reference asset.</p>
      <div class="proof-actions">${button('storage','Save state proof')}<a class="outline watch-inbox" href="https://testnet.bscscan.com/tx/${ledger.tx}" rel="noopener noreferrer" target="_blank">BscScan ${icon(ArrowUpRight,15)}</a></div>`)
    }
    const demo=pin===board.pin
    show('Deployment evidence',`<div class="eyebrow">${icon(Layers)} BSC TESTNET · CHAIN 97</div>
    ${demo?`<h3>Two matching simulations</h3><p>Saved at block ${probe.height}. BNB Chain’s node and PublicNode checked the OpenFour Registry and Core, verified five possession proofs and returned matching runtime code.</p>
      <div class="results"><strong>${icon(Check)} 7,278,228 gas estimated by both nodes</strong>
      <p>Read-only call. No deployment or transaction hash.</p></div>`:
      `<p>${ledger.tx?'The attached deployment claim requires two-provider verification with the CLI.':'This is a local EVM rehearsal with simulated OpenFour reads. No transaction was sent.'}</p>`}
      <dl><dt>OpenFour reference · MORE fork</dt><dd>${meta.asset.token}</dd>
      <dt>Creation data hash</dt><dd>${ledger.creationHash}</dd>
      <dt>Runtime hash</dt><dd>${ledger.runtimeHash}</dd>
      ${ledger.tx?`<dt>Claimed deployment</dt><dd>${ledger.tx}</dd>`:''}</dl>
      <p>WATCH is an independent test credential. It carries no rights in the referenced token.</p>
      ${demo?button('probe','Download RPC summary'):''}`)
  }
  if(key==='storage'&&result.storage)return import('../docs/example/bsc-storage.json',{with:{type:'json'}}).then(m=>file('state-proof',m.default))
  if(key==='probe')return file('simulation',probe)
  if(key==='send'&&member){
    show('Save an anonymous report',`<p>The report file contains a hostname and proof. Transfer metadata may identify you.</p>
      <select id="report-host" aria-label="Fictional domain">${HOSTS.map(h=>`<option>${h}</option>`).join('')}</select>${button('prove','Generate report','primary wide')}`)
  }
  if(key==='prove'&&member){
    const host=$('report-host').value
    modal.close()
    act(async()=>{
      const entry=await run({op:'signal',board:bundle.board,anchor:result.anchor,host})
      sent.set(host,entry);file('report',entry)
      return 'Report saved locally. Load the updated pilot to check inclusion.'
    })
  }
})
reset()
async function start(){
  const bsc=showcase||location.hash==='#bsc'
  await act(()=>bsc?load(pilot,checkpoint):load(sample,receipt))
}
window.addEventListener('hashchange',start)
await start()
