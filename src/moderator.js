import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import './room.css'
import './moderator.css'
import { createElement, ShieldCheck,Inbox,Check,ChevronRight,Globe,LockKeyhole,FileCheck2,
  Download,RefreshCw,ShieldAlert,FolderOpen,X,ArrowRight } from 'lucide'
import { requireThat,THRESHOLD } from './policy.js'
import { checkReceipt,LOCAL } from './room-policy.js'
import { LIVE_WATCH } from './watch.js'
import { ROUND,takeReceipt } from './receipt-transfer.js'
import { actions,currentCase,decide,parseRoom,reviewItems,warning,fieldReview,checkFieldAnchor } from './moderation.js'
import sample from '../docs/example/five-seats.json'
import sampleReceipt from '../docs/example/five-receipt.json'
import watchBoard from '../docs/example/watch-board.json'
import watchBatch from '../docs/example/watch-batch.json'
import watchReceipt from '../docs/example/watch-receipt.json'

const $=id=>document.getElementById(id)
const icon=(i,n=17)=>createElement(i,{width:n,height:n,'aria-hidden':'true','stroke-width':1.9}).outerHTML
const btn=(id,label,cl='outline')=>`<button id="${id}" class="${cl}">${label}</button>`
const by=(id,fn)=>{if($(id))$(id).onclick=fn}
const modal=$('modal')
const worker=new Worker(new URL('./room-worker.js',import.meta.url),{type:'module'})
const key=(pin,suffix)=>'canary.moderator.v1.'+pin+'.'+suffix
const load=(pin,suffix)=>JSON.parse(sessionStorage.getItem(key(pin,suffix))||'null')
let board,items,result,host,source,link,previewCard,working=false
const short=x=>x.slice(0,9)+'…'+x.slice(-6)
function info(text,err=false){
  $('feedback').className=text?(err?'alert':'success'):''
  $('feedback').textContent=text
}
function show(title,body){
  modal.innerHTML=`<div class="heading"><h2 id="dialogTitle">${title}</h2>${btn('exit',icon(X,20),'close')}</div>${body}`
  $('exit').setAttribute('aria-label','Close')
  by('exit',()=>modal.close())
  modal.showModal()
}
function download(name,contents){
  const a=document.createElement('a')
  a.download='canary-'+name
  a.href=URL.createObjectURL(new Blob([contents],{type:name.endsWith('.txt')?'text/plain;charset=utf-8':'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
async function accept(data,anchor,label,room=null){
  const watch=!!data?.batch
  const next=watch?data.board:data
  requireThat(anchor&&typeof anchor==='object'&&next?.meta&&(watch||next.meta.mode===LOCAL),'Expected verified inputs')
  if(room)requireThat(!watch&&next.meta.roomId===room.id,'Unexpected room')
  const assessment=await new Promise((resolve,reject)=>{
    worker.onmessage=e=>e.data.ok?resolve(e.data.value):reject(Error(e.data.error))
    worker.onerror=()=>reject(Error('Proof worker failed'))
    worker.postMessage(watch?{op:'watch',bundle:data,anchor}:{op:'audit',board:next,anchor})
  })
  const earlier=load(next.pin,'anchor')
  if(earlier)checkReceipt(next,earlier)
  const rows=reviewItems(next,assessment)
  sessionStorage.setItem(key(next.pin,'anchor'),JSON.stringify(assessment.anchor))
  if(board?.pin!==next.pin||!rows.some(x=>x.host===host&&x.ready))host=rows[0].host
  board=next;result=assessment;items=rows;link=room;source=label;previewCard=null
  render()
}
async function acceptField(data,label,expectedPin){
  const {board:next,result:assessment}=await fieldReview(data)
  if(expectedPin!==undefined)requireThat(next.pin===expectedPin&&assessment.field.mode==='bench','Unexpected round')
  const earlier=load(next.pin,'anchor')
  if(earlier!==null)checkFieldAnchor(next,earlier)
  let card=null
  if(assessment.field.mode==='bench'){
    const {issueCard}=await import('./quorum.js')
    const {contextFor,verifyLaunchSignal}=await import('./launch-signal.js')
    card=await issueCard(data)
    await verifyLaunchSignal(contextFor(next.pin),card)
  }
  const rows=reviewItems(next,assessment)
  sessionStorage.setItem(key(next.pin,'anchor'),JSON.stringify(assessment.anchor))
  board=next;result=assessment;items=rows;host=rows[0].host;link=null;source=label;previewCard=card
  render()
}
async function fieldSample(){
  const {default:data}=await import('../docs/example/field-bench.json')
  await acceptField(data,'Field sample')
}
async function check(fn){
  if(working)return
  working=true
  $('app').inert=true
  info('Verifying membership proofs, duplicate identifiers and receipt…')
  try{
    await fn()
    info('')
  }catch{
    info('Evidence rejected. Check the file size, proofs and saved checkpoint.'+(board?' The previous verified snapshot is still shown.':''),true)
    if(!board)$('app').textContent='Load a Field receipt or an evidence export with its separate checkpoint.'
  }finally{working=false;$('app').inert=false}
}
async function refresh(room){
  const response=await fetch('/api/rooms/'+room.id,{signal:AbortSignal.timeout(12000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
  requireThat(response.ok,'Room unavailable')
  const snapshot=await response.json()
  await accept(snapshot.board,room.anchor,'Shared ROOM',room)
}
function status(x){
  if(!x.ready)return result.field?'Round complete':'Watching'
  const entry=currentCase(board,result,x.host,load(board.pin,x.host))
  if(!entry)return 'Review due'
  return {hold:'Investigating',caution:'Draft ready',close:'Closed'}[entry.action]
}
function render(){
  const row=items.find(x=>x.host===host)
  const field=result.field
  const size=field?.newCredentials??board.meta.members.length
  const stored=load(board.pin,host)
  const saved=currentCase(board,result,host,stored)
  const open=items.filter(x=>x.ready&&status(x)!=='Closed').length
  const selected=saved?.action||'hold'
  $('app').innerHTML=`<div class="scope">
    <div>${icon(ShieldCheck,21)} <strong>${source}</strong><span>${result.verified} verified reports · ${field?field.passes+' passes':size+' test passes'}</span></div>
    <div>${btn('evidence',icon(FileCheck2)+' View evidence','text')}${link?btn('refresh',icon(RefreshCw)+' Refresh'):''}</div></div>
    ${field?`<p class="success">5 fresh credentials · 5 confirmations · 20 proofs verified. ${field.mode==='bench'?'One-machine rehearsal.':'Witness session. Human presence unverified.'}</p>`:result.storage?`<p class="success">Five WATCH balances and controllers checked at block ${result.storage.height}. One operator, fictional reports.</p>`:board.meta.mode===LIVE_WATCH?'<p class="alert">This is an imported BSC claim. Check the deployed allocation with the WATCH CLI before relying on it.</p>':''}
    <section class="inbox-grid"><aside class="card">
      <div class="heading"><h2>Review queue</h2><span class="badge">${open} open</span></div>
      <p class="muted">Three distinct reports trigger a manual review.</p>
      <div class="cases">${items.map((x,i)=>`<button data-host="${i}" aria-pressed="${x.host===host}" class="case">
        <i>${icon(x.ready?ShieldAlert:Globe,21)}</i><span><strong>${x.host}</strong><small>${status(x)} · ${x.count} report${x.count===1?'':'s'}</small></span>${icon(ChevronRight,16)}</button>`).join('')}</div>
      <div class="note">${icon(LockKeyhole,16)} Decisions stay in this tab. They never edit the evidence or notify a community.</div>
    </aside><article class="card">
      <div class="eyebrow">${icon(Inbox)} ${status(row).toUpperCase()}</div>
      <h2>${host}</h2>
      <div class="counts"><strong>${row.count} / ${size}</strong>
        <span>distinct credentials reported this domain</span></div>
      ${row.count===size?'<div class="alert">Full participation reveals that every pass reported.</div>':field&&row.count===0?'<div class="alert">Zero reports in a complete round reveal that every credential passed.</div>':''}
      ${stored&&!saved?'<p class="alert">The evidence has changed. Review this domain again.</p>':''}
      ${row.ready?`<p class="muted">The proofs verify membership. A moderator must check the claim.</p>
        <details id="exercise"><summary>Check the fictional project bulletin</summary>
          <p>The exercise project lists only <code>moonfin.example</code> and <code>help.moonfin.example</code>. Its sample announcement says no claim campaign is running. An unlisted domain alone does not establish harm.</p>
          <p>These fictional details are for training. They make no statement about the real OpenFour launch.</p></details>
        <fieldset><legend>Manual review</legend>
        <label><input type="checkbox" id="channels" ${saved?.checks.channels?'checked':''}> I checked the project’s published domains.</label>
        <label><input type="checkbox" id="team" ${saved?.checks.team?'checked':''}> I checked the team’s announcements.</label></fieldset>
        <label class="select-action">Next step<select id="decision">${Object.entries(actions).map(([id,label])=>`<option value="${id}" ${selected===id?'selected':''}>${label}</option>`).join('')}</select></label>
        <p id="prompt" class="note"></p>
        ${btn('save',icon(Check)+' Save local decision','primary wide')}
        ${saved?`<div class="proof-actions">${btn('case-file',icon(Download)+' Review record')}${saved.action==='caution'?btn('draft','Preview caution '+icon(ArrowRight)):''}</div>`:''}`:
        field?'<p class="muted">All five replies are final. Fewer than three reports means no escalation in this round. The link could still be unsafe.</p>':
        `<p class="muted">${THRESHOLD-row.count} more distinct reports needed to open a review. The moderator cannot publish a warning from this page.</p>`}
    </article></section>
    <div class="banner"><span>Policy pin · <code>${short(board.pin)}</code> · ${field?'Final log '+short(board.head):'Verified through entry '+result.anchor.size}</span>${btn('receipt',icon(Download)+(field?' Save checkpoint':' Save receipt'),'text')}</div>`
  for(const el of document.querySelectorAll('[data-host]'))el.onclick=()=>{
    host=items[Number(el.dataset.host)].host;info('');render()
  }
  const checks=()=>({channels:$('channels').checked,team:$('team').checked})
  if(row.ready){
    const update=()=>{
      const v=checks()
      $('save').disabled=$('decision').value!=='hold'&&!(v.channels&&v.team)
      $('prompt').textContent=$('save').disabled?'Complete both checks or keep investigating.':'Exercise only. No external message will be sent.'
      for(const id of ['draft','case-file'])if($(id))$(id).disabled=saved?.action!==$('decision').value||
        saved.checks.channels!==v.channels||saved.checks.team!==v.team
    }
    for(const field of ['decision','channels','team'])$(field).onchange=update
    update()
    by('save',()=>{
      const entry=decide(board,result,host,$('decision').value,checks())
      sessionStorage.setItem(key(board.pin,host),JSON.stringify(entry))
      render()
      info('Decision saved in this tab. Nothing was sent.')
      if(entry.action==='caution')preview(entry)
    })
    by('draft',()=>preview(saved))
    by('case-file',()=>download('review.json',JSON.stringify(saved,null,2)))
  }
  by('receipt',()=>download(field?'field-checkpoint.json':'review-receipt.json',JSON.stringify(result.anchor,null,2)))
  by('refresh',()=>check(()=>refresh(link)))
  by('evidence',()=>show('Evidence snapshot',`<p>The reporter’s credential is hidden. Counts refer to distinct passes. A single person may control several passes.</p>
    <dl><dt>Policy pin</dt><dd>${board.pin}</dd><dt>Verified log head</dt><dd>${board.head}</dd></dl>
    <p>Compare this pin with the organizer. Save receipts independently. The review record is an unsigned local note.</p>
    ${previewCard?`<h3>Public proof card · Bench</h3>
    <p>Keep the full receipt inside the group. This file exposes five commitments and three matching choices. Anyone with the original receipt can still see the exact tally. No file is published.</p>
    ${btn('card-export',icon(Download)+' Save proof card','primary wide')}
    <p><a href="/signal.html" target="_blank" rel="noopener">Verify on the token page ↗</a></p>`:''}`))
  $('evidence').addEventListener('click',()=>by('card-export',()=>{
    if(previewCard)download('proof-card.json',JSON.stringify(previewCard)+'\n')
  }))
}
function preview(entry){
  show('Community caution',`<div class="toolbar">${btn('en','English')}${btn('zh','简体中文')}</div>
    <blockquote id="copy"></blockquote><p>Draft only. No wallet, seat identifier, counts or links are included.</p>
    ${btn('download',icon(Download)+' Save draft as text','primary wide')}`)
  const set=lang=>{$('copy').textContent=warning(entry,lang);$('copy').lang=lang}
  set('en')
  by('en',()=>set('en'));by('zh',()=>set('zh'))
  by('download',()=>download('caution.txt',$('copy').textContent))
}
by('privacy',()=>show('Who sees this?',`<p>Anyone with the room snapshot can review public proofs. This page is a local workspace for the project’s moderator. There is no official moderator account or access control.</p>
  <p>A report identifies a domain, not the author. Small groups, timing and file delivery may reveal who acted. No draft is sent to a project, platform or chat.</p>`))
by('reset',()=>{
  if(!board||working)return
  show('Clear local decisions?',`<p>This clears your choices for this round only. The verified log and retained history checkpoint remain intact.</p>${btn('clear','Clear decisions','outline wide')}`)
  by('clear',()=>{for(const x of items)sessionStorage.removeItem(key(board.pin,x.host));modal.close();render();info('Decisions cleared.')})
})
by('example',()=>{if(!working){history.replaceState(null,'','/moderator.html');check(()=>accept(sample,sampleReceipt,'ROOM sample'))}})
by('field',()=>{
  if(working)return
  show('Verify a Field receipt',`<p>Choose your full group receipt (JSON up to 64 KiB). This browser checks all 20 proofs. The checkpoint and local review decisions can remain in tab storage. No file is uploaded.</p>
    <form id="field-form"><label>Field receipt<input type="file" accept=".json" id="field-file" required></label>
    <button class="primary wide">Verify and open</button></form>
    ${btn('field-sample','Try the one-machine rehearsal','text')}`)
  by('field-sample',()=>{
    modal.close()
    check(async()=>{await fieldSample();history.replaceState(null,'','/moderator.html#field')})
  })
  $('field-form').onsubmit=e=>{
    e.preventDefault()
    const file=$('field-file').files[0]
    modal.close()
    check(async()=>{
      requireThat(file&&file.size<=65536,'File size limit')
      await acceptField(JSON.parse(await file.text()),'Imported Field receipt')
      history.replaceState(null,'','/moderator.html#field-import')
    })
  }
})
$('import').innerHTML=icon(FolderOpen)+' Load evidence'
by('import',()=>{
  if(working)return
  show('Load evidence',`<p>Choose a shared room export or WATCH pilot, plus a receipt retained separately. The files stay in your browser.</p>
    <form id="files"><label>Room or pilot export<input type="file" accept=".json" id="log" required></label>
    <label>Saved receipt<input type="file" accept=".json" id="anchor" required></label>
    <button class="primary wide">Verify and open</button></form>`)
  $('files').onsubmit=e=>{
    e.preventDefault()
    const file=$('log').files[0],receipt=$('anchor').files[0]
    modal.close()
    check(async()=>{
      requireThat(file.size<=131072&&receipt.size<=1024,'File size limit')
      const data=JSON.parse(await file.text())
      await accept(data,JSON.parse(await receipt.text()),data?.batch?'Imported WATCH':'Imported ROOM')
      history.replaceState(null,'','/moderator.html#files')
    })
  }
})
check(async()=>{
  if(location.hash===ROUND){
    try{
      const {pin,receipt}=await takeReceipt()
      requireThat(typeof pin==='string','Missing roster pin')
      return await acceptField(receipt,'Current simulation',pin)
    }catch{
      $('app').textContent='This tab needs a fresh handoff. Use Open in Moderator on the signal page, or choose Field receipt to open a saved file.'
      return
    }
  }
  if(location.hash==='#field')return fieldSample()
  if(location.hash==='#field-import'){
    $('app').textContent='Reopen the Field receipt to verify it on this device.'
    setTimeout(()=>$('field').click(),0)
    return
  }
  if(location.hash==='#bsc'){
    const {pilot,checkpoint}=await import('./bsc-example.js')
    return accept(pilot,checkpoint,'BSC testnet · WATCH')
  }
  if(location.hash==='#watch')return accept({board:watchBoard,batch:watchBatch},watchReceipt,'WATCH sample')
  if(!location.hash)return accept(sample,sampleReceipt,'ROOM sample')
  if(['#files','#load'].includes(location.hash)){
    $('app').textContent='Load a pilot or room export and its receipt to review it here.'
    setTimeout(()=>$('import').click(),0)
    return
  }
  if(import.meta.env.MODE==='showcase')throw Error('Shared rooms are local only')
  await refresh(parseRoom(location.hash))
})
window.addEventListener('hashchange',()=>location.reload())
