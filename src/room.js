import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import './room.css'
import { createElement, ShieldCheck, Users, LockKeyhole, Copy, Receipt, Download, ArrowRight,
  ArrowUpRight, Fingerprint, Check, Radio, Layers, ChevronRight, X, Globe, BellRing, ScanLine,
  Ticket, ShieldAlert, Gift, Coins, Droplets, RefreshCw } from 'lucide'
import { HOSTS, THRESHOLD, digest, requireThat } from './policy.js'
import { LOCAL, launch, reference, isId, checkReceipt, preflight } from './room-policy.js'
import { collectFiles, portable } from './exchange.js'
import { moderatorURL } from './moderation.js'
import { review } from './review.js'

const $=s=>document.getElementById(s)
const icon=(i,size=17)=>createElement(i,{width:size,height:size,'aria-hidden':'true','stroke-width':1.85}).outerHTML
const action=(id,label,cls='text',disabled=false)=>`<button data-action="${id}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
const short=s=>s.slice(0,9)+'…'+s.slice(-6)
const note=s=>`<div class="note">${icon(LockKeyhole,15)} ${s}</div>`
const label=(name,value)=>`<div class="stat"><span>${name}</span><strong>${value}</strong></div>`
const modal=$('modal')
const header=`<div class="eyebrow">${icon(Radio)} SHARED WATCH</div>`
let id, invite, links, member, room, result, anchor, evidence, selected=0
let status='', error='', busy=false, refreshing=false, timer, toastTimer
const saved=k=>'canary.v2.'+id+'.'+k
const save=(k,v)=>sessionStorage.setItem(saved(k),JSON.stringify(v))
const read=k=>JSON.parse(sessionStorage.getItem(saved(k))||'null')
const url=(secret='')=>location.origin+'/room.html#'+id+(secret?'/'+secret:'')
const worker=new Worker(new URL('./room-worker.js',import.meta.url),{type:'module'})
let task, queue=Promise.resolve()
worker.onmessage=({data})=>{ if(data.ok) task.resolve(data.value);else task.reject(Error(data.error)) }
worker.onerror=()=>task?.reject(Error('Cannot load proof worker'))
function run(payload){
  const next=()=>new Promise((resolve,reject)=>{ task={resolve,reject};worker.postMessage(payload) })
  queue=queue.then(next,next)
  return queue
}
async function api(path,data) {
  const r=await fetch('/api/'+path,{signal:AbortSignal.timeout(18000),method:data?'POST':'GET',credentials:'omit',cache:'no-store',
    referrerPolicy:'no-referrer',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined})
  if(!r.headers.get('content-type')?.includes('application/json')) throw Error('Use the shared relay on port 43181.')
  const out=await r.json()
  if(!r.ok) throw Error(out.error||'Request failed')
  return out
}
function safe(s) {
  const elem=document.createElement('span')
  elem.textContent=s
  return elem.innerHTML
}
function toast(text){
  $('toast').textContent=text
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400)
}
function show(title,html){
  modal.innerHTML=`<div class="heading"><h2 id="dialogTitle">${title}</h2><button data-action="close" class="close" aria-label="Close">${icon(X,22)}</button></div>${html}`
  modal.showModal()
}
function download(name,data) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download='canary-'+name+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function feedback() {
  return error?`<div class="alert" role="alert">${icon(ShieldAlert)} ${safe(error)}</div>`:
    status?`<div role="status" class="success">${icon(busy?RefreshCw:Check)} ${safe(status)}</div>`:''
}
const staticClient=location.port==='43179'
if(staticClient) document.querySelector('.tools .demo').lastChild.textContent='Static client'
const openDevice=portable({show,run,download})
const verifyButton=()=>action('chain',icon(ScanLine)+' Replay balance proof','outline wide')
function landing(){
  return `<section class="hero">
    ${header}<h1>Spot it together.</h1>
    <p>Count suspicious link sightings across browsers. Keep the reporting pass out of the public log.</p>
    <a class="text" href="/signal.html">Try the OpenFour signal ${icon(ArrowUpRight,16)}</a>
  </section>
  <section class="grid">
    <article class="card">
      ${staticClient?`<div class="eyebrow">${icon(Fingerprint)} FILE EXCHANGE</div>
      <h2>Join on this computer</h2>
      <p>Generate a pass here. Exchange JSON files with the moderator and verify the group before reporting.</p>
      ${action('portable',icon(Download)+' Use a separate device','primary wide')}
      ${note('This page works without a shared relay. File transfers may identify the sender.')}
      <div class="device-links">${action('review',icon(Receipt)+' Verify a saved room')}</div>`:`
      <div class="eyebrow">${icon(Users)} MULTI-USER EXERCISE</div>
      <h2>Start a private room</h2>
      <p>Open one invitation per browser or tab. Each participant creates a separate pass. Three distinct reports trigger a review.</p>
      <div class="controls"><label>Invitations<select id="size" aria-label="Invitations">${[3,4,5,6,7,8].map(n=>`<option value="${n}" ${n===5?'selected':''}>${n} seats</option>`).join('')}</select></label>
      ${action('create','Create room '+icon(ArrowRight),'primary',busy)}</div>
      ${feedback()}
      ${note('Use five seats and leave two silent. With only three seats, a full count reveals everyone reported.')}
      <div class="device-links">${action('review', icon(Receipt)+' Verify a saved room '+icon(ArrowUpRight,16))}
        ${action('portable',icon(Download)+' Use a separate device')}</div>
`}
    </article>
    <article class="card">
      <div class="eyebrow">${icon(Layers)} BSC TESTNET · OPENFOUR FORK</div>
      <h2>Testnet balance proof</h2>
      <p>Inspect two public contracts for TSLAM41395, a test token from the MORE project.</p>
      <div class="box">${label('Liquidity pool','200,000 tokens')}${label('Launch vault','0 tokens')}</div>
      ${verifyButton()}
      <div class="note">${icon(ShieldAlert,15)} Holder enrollment blocked · Only ${preflight().available} possible wallet at the launch snapshot.</div>
    </article>
  </section>`
}
function progress(){
  return `<div class="box">${label('Passes enrolled',room.enrolled+' / '+room.seats)}
    <div class="trail">${Array.from({length:room.seats},(_,i)=>`<i class="${i<room.enrolled?'on':''}"></i>`).join('')}</div>
    <p class="mute">All invitations must be claimed before reporting. The group then locks for this round.</p></div>`
}
function invitations(){
  return `<article class="card"><div class="eyebrow">${icon(Ticket)} ONE-TIME INVITATIONS</div>
    <h2>Open each seat once</h2><p>Use separate tabs or copy an invitation into another browser on this computer. Keep the tabs open.</p>
    ${links.map((secret,i)=>`<div class="seat">Seat ${String(i+1).padStart(2,'0')}
      <a href="${url(secret)}" target="_blank" rel="noopener noreferrer">Open seat ${icon(ArrowUpRight,16)}</a>
      ${action('invite-'+i,icon(Copy,14)+' Copy','outline')}</div>`).join('')}
      ${action('import-joins',icon(Download)+' Import enrollments','outline wide')}
      ${note('Invitation links are bearer credentials. The server stores hashes for unused invitations.')}
    </article>`
}
function lobby(){
  const participant=!!member || !!invite
  return `<section class="grid"><article class="card">
    <div class="eyebrow">${icon(participant?Fingerprint:Radio)} ${participant?'PARTICIPANT':'MODERATOR'}</div>
    <h2>${invite?'Claim your seat':member?'Your pass is ready':'Waiting for participants'}</h2>
    <p>${invite?'Your tab generates a secret and proves it controls the matching commitment. Only the commitment and enrollment proof go to the local relay with your invitation.':member?'Keep this tab open. You can report once every participant has joined.':'This board starts at zero. A moderator can inspect the count without a reporting pass.'}</p>
    ${progress()}
    ${invite?action('enroll',icon(Fingerprint,20)+' Create my pass','primary wide',busy):''}
    ${feedback()}
    ${note('The secret stays in this tab’s session storage. Closing the tab may lose your pass.')}
    </article>
    ${links?invitations():`<article class="card"><div class="eyebrow">${icon(ShieldCheck)} ENROLLMENT RULE</div>
      <h2>One pass per invite</h2><p>The local contract assigns one non-transferable ROOM token to each enrolled commitment. Each token represents a test seat. It does not prove ownership of a BSC wallet.</p>
      ${verifyButton()}</article>`}</section>`
}
function closed(){
  const {board}=room
  const {counts,verified,review}=result
  const eligible=board.meta.members.includes(member)
  const host=HOSTS[selected]
  return `<section class="grid">
    <article class="card">
      <div class="heading"><h2>Shared watchlist</h2><span class="badge">${icon(ShieldCheck,16)} ${verified} verified</span></div>
      <p class="mute" style="margin-top:12px">Three passes flag a fictional domain for human review.</p>
      ${HOSTS.map((h,i)=>`<button class="row ${selected===i?'active':''}" data-action="row-${i}" aria-pressed="${selected===i}">
        <span class="type t${i}">${icon([Gift,Coins,Droplets][i],22)}</span><strong>${h}</strong>
        <span class="score ${review.includes(h)?'flag':''}">${icon(review.includes(h)?BellRing:Users)} ${counts[h]}${counts[h]<=THRESHOLD?'/3':''}</span>${icon(ChevronRight,16)}</button>`).join('')}
      ${review.includes(host)?`<div class="success">${icon(BellRing)} In review · Harm is unconfirmed.</div>`:''}
      ${counts[host]===room.seats?'<div class="alert">Full participation reveals that every pass reported this domain.</div>':''}
      ${eligible?action('signal',icon(Fingerprint,20)+' I saw this link','primary wide',busy):
          note('Observer view. Only enrolled tabs can generate a report.')}
      ${!eligible&&review.length?`<a class="primary wide inbox-link" target="_blank" rel="noopener" href="${moderatorURL(board)}">Open moderator inbox ${icon(ArrowUpRight)}</a>`:''}
      ${feedback()}
    </article>
    <article class="card"><div class="eyebrow">${icon(LockKeyhole)} ${eligible?'YOUR PASS · MEMBER':'OBSERVER · READ ONLY'}</div>
      <h2>Verify the room</h2>
      <p>Check the roster pin with other participants. Save a receipt to detect changes to the verified entries.</p>
      <div class="box">${label('Local ROOM supply',board.meta.ledger.totalSupply+' passes')}
        ${label('OpenFour reference','TSLAM41395')}</div>
      <div class="key">Policy pin <code>${short(board.pin)}</code>${action('pin',icon(Copy,15)+' Copy')}</div>
      <div class="key">Log head <code>${short(board.head)}</code>${action('log',icon(ScanLine,15)+' Inspect')}</div>
      <div class="proof-actions">${action('receipt',icon(Receipt)+' Save receipt','outline')}${action('export',icon(Download)+' Export log','outline')}</div>
      ${eligible?'':action('import-reports',icon(Download)+' Import reports','outline wide')}
      ${action('verify',icon(ShieldCheck)+' Recheck proofs','outline wide',busy)}
    </article>
  </section>`
}
function render(){
  $('moderate').href=room?.board?moderatorURL(room.board):'/moderator.html'
  if(!id) $('app').innerHTML=landing()
  else if(!room) $('app').innerHTML=`<section class="page-head">${header}<h1>Opening room</h1>${feedback()}</section>`
  else $('app').innerHTML=`<section class="room-head">
    <div>${header}<h1>Room ${id.slice(2,8).toUpperCase()}</h1>
    <p>${room.board?'Group locked · '+room.seats+' local passes':'Enrollment open · Local EVM test passes'}</p></div>
    ${action('observer',icon(Copy)+' Copy observer link','outline')}</section>
    ${room.board?closed():lobby()}
    <div class="banner"><span>OpenFour testnet reference · Example domains only · No allegation about the token</span>
      ${action('chain','Inspect balance evidence '+icon(ArrowUpRight))}</div>`
}
async function inspect(){
  show('BSC testnet evidence','<p id="checking">Replaying saved account and storage proofs…</p>')
  const [{sample},{checkCheckpoint}]=await Promise.all([
    staticClient?import('../docs/state-proof.json').then(m=>({sample:m.default})):api('evidence'),
    import('./state-proof.js')
  ])
  const local=await checkCheckpoint(sample)
  requireThat(local.verified && local.blocked && sample.stateRoot===launch.stateRoot &&
    sample.token.toLowerCase()===launch.token.toLowerCase() && sample.poolBalance==='200000000000000000000000' &&
    sample.vaultBalance==='0','Unrecognized state proof')
  evidence=sample
  if(!modal.open) return
  show('BSC testnet evidence',`<div class="eyebrow">${icon(Globe)} PUBLIC CONTRACTS · CHAIN 97</div>
  <h3>TSLAM41395 · MORE testnet fork</h3>
  <p>The test launch at block ${reference.launch.blockNumber} belongs to another project. Two RPC providers agreed on the pool and vault at block ${launch.block}. A later state proof verifies the same amounts independently.</p>
  <div class="results" id="proven"><strong>${icon(ShieldCheck)} State proof verified · #${launch.stateBlock}</strong>
    <p>Pool · 200,000 tokens <br>Vault · 0 tokens</p><p>Browser verified the paths · Altered balance rejected</p></div>
  <div id="preflight" class="box"><h3>Holder enrollment blocked</h3>
  <p>At #${launch.block}, the supply reconciles to one contract and just ${preflight().available} positive address without code. The minimum is ${preflight().minimum} eligible addresses for three reports. This count cannot prove ownership.</p></div>
  <p>Local rehearsal passes are separate. The state proof checks the two contracts against the saved root.</p>
  <dl><dt>Token contract</dt><dd>${launch.token}</dd><dt>Trusted state root</dt><dd>${launch.stateRoot}</dd></dl>
  <div class="proof-actions">${action('state-file',icon(Download)+' State proof','outline')}${action('event-file',icon(Download)+' Launch data','outline')}</div>`)
}
function limits(){
  show('What stays private?',`<h3>Eligibility and reports are separate</h3>
  <p>Each tab holds one secret. The relay sees a one-time invite and commitment during enrollment. During reporting it receives a domain and proof, including a per-domain nullifier. No pass label, holder address or invitation is in the report.</p>
  <h3>What a reviewer learns</h3><p>Anyone with the observer link can see the roster of public commitments, report order, domains and proofs. Three distinct passes trigger a review. One person could hold all three. A full count reveals that every pass reported. Even a partial count can be identifying when others disclose their actions.</p>
  <h3>Limits</h3><p>This loopback service can observe timing. Small groups, device access and unique invitations can identify people. No network anonymity is provided. Local ROOM balances come from an in-memory EVM. They never represent testnet wallet ownership.</p>`)
}

async function sync(force=false){
  if(refreshing && !force) return
  if(refreshing) { await new Promise(resolve=>setTimeout(resolve,50));return sync(force) }
  refreshing=true
  try{
    const next=await api('rooms/'+id)
    requireThat(next.mode===LOCAL && next.id===id && Number.isInteger(next.seats) && next.seats>=3 &&
      next.seats<=8 && Number.isInteger(next.enrolled),'Invalid room details')
    const board=next.board
    if (board && (board.records?.length>24 || board.pin!==board.pin?.toLowerCase())) throw Error('Invalid board')
    if(anchor && !board) throw Error('A previously locked group disappeared')
    if(!force && room && digest(next)===digest(room)) return
    if(board){
      requireThat(board.meta.roomId===id && board.meta.mode===LOCAL && board.meta.members.length===next.seats,'Wrong room')
      if(member && !invite) requireThat(board.meta.members.includes(member),'Your enrollment was omitted')
      const verified=await run({op:'audit',board,anchor})
      result=verified
      anchor=verified.anchor
      save('anchor',anchor)
      links=null;sessionStorage.removeItem(saved('links'))
    }
    room=next
    render()
  } finally {refreshing=false}
}
async function join(){
  let seed=read('seed')
  if(!seed) {seed=Array.from(crypto.getRandomValues(new Uint8Array(32)));save('seed',seed)}
  member=await run({op:'identity',seed})
  const enrollment=await run({op:'enroll',roomId:id,invite})
  await api('rooms/'+id+'/enroll',{invite,...enrollment})
  save('joined',true)
  invite=null
  sessionStorage.removeItem(saved('invite'))
}
async function signal(){
  const board=room.board
  const record=await run({op:'signal',board,anchor,host:HOSTS[selected]})
  const receipt=await api('rooms/'+id+'/report',record)
  const latest=await api('rooms/'+id)
  checkReceipt(latest.board,receipt)
  const own=latest.board.records[receipt.size-1]
  requireThat(own?.proof.nullifier===record.proof.nullifier && own.host===record.host,'Missing report')
  checkReceipt(latest.board,anchor)
  await run({op:'audit',board:latest.board,anchor})
  save('submission',receipt)
  anchor=receipt
  save('anchor',anchor)
  return 'Accepted · Included at entry '+receipt.size
}
async function copy(text){
  try {await navigator.clipboard.writeText(text);toast('Copied to clipboard')}
  catch {show('Copy value',`<pre>${safe(text)}</pre>`)}
}
async function operate(message,action){
  if(busy) return
  busy=true;error='';status=message;render()
  try {
    while(refreshing) await new Promise(resolve=>setTimeout(resolve,50))
    const next=await action()
    if(id) await sync(true)
    status=next||''
  } catch(e) {
    error=e.message==='Duplicate nullifier'?'Duplicate blocked. This pass already reported this domain.':e.message
    status=''
  } finally {busy=false; render()}
}

document.addEventListener('click',async e=>{
  const key=e.target.closest('[data-action]')?.dataset.action
  if(!key) return
  if(key==='portable' && !id && !busy)return openDevice()
  if(key==='import-joins' || key==='import-reports')
    return collectFiles({show,api,id,links:key==='import-joins'?links:null,refresh:()=>sync(true)})
  if(key==='review') return review({show,run,download})
  if(key==='close') return modal.close()
  if(key==='limits') return limits()
  if(key==='chain') return inspect().catch(()=>show('Proof could not be verified','<p>Check that the shared server is running on port 43181 and the local proof matches the expected root.</p>'))
  if(key==='state-file') return download('state',evidence)
  if(key==='event-file') return download('event',reference)
  if(key==='observer') return copy(url())
  if(key.startsWith('invite-')) return copy(url(links[Number(key.slice(7))]))
  if(key==='pin') return copy(room.board.pin)
  if(key==='receipt') return download('receipt',anchor)
  if(key==='export') return download('room',room.board)
  if(key==='log'){
    show('Public proof log',`<p>Only a domain and a zero-knowledge proof appear in each entry. Compare your receipt against this file with the offline verifier.</p><pre id="raw"></pre>${action('export',icon(Download)+' Export log','outline wide')}`)
    $('raw').textContent=JSON.stringify(room.board.records,null,2);return
  }
  if(busy) return
  if(key==='create'){
    const seats=Number($('size').value)
    return operate('Preparing invitations',async()=>{
      const created=await api('rooms',{seats,mode:LOCAL})
      requireThat(isId(created.id) && created.invites.length===seats && created.invites.every(isId),'Invalid invitation')
      id=created.id; links=created.invites
      save('links',links)
      history.replaceState(null,'',url())
    })
  }
  if(key==='enroll') return operate('Proving control of your pass…',join)
  if(key==='signal') return operate('Creating your proof in this tab…',signal)
  if(key==='verify') return operate('Rechecking all entries…',async()=>{await sync(true);return 'Every entry verified against your saved history.'})
  if(key.startsWith('row-')) {selected=Number(key.slice(4));status=error='';render()}
})
async function start(){
  const parts=location.hash.slice(1).split('/')
  if(isId(parts[0])){
    id=parts[0]
    if(isId(parts[1])){
      save('invite',parts[1])
      history.replaceState(null,'',url())
    }
    invite=read('invite')
    links=read('links')
    anchor=read('anchor')
    if(read('joined') && read('seed')) member=await run({op:'identity',seed:read('seed')})
    await operate('Loading shared state…',async()=>{})
  } else render()
  timer=setInterval(async()=>{
    if(!id || busy || refreshing || modal.open) return
    try {await sync()} catch(e) {error='Sync stopped · '+e.message;render();clearInterval(timer)}
  },1400)
}
window.addEventListener('hashchange',()=>location.reload())
start()
