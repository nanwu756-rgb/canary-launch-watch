// Separate installations exchange narrow JSON files. There is no outbound transfer API.
import { HOSTS, digest, exactFields, requireThat } from './policy.js'
import { LOCAL, isId } from './room-policy.js'

const $=id=>document.getElementById(id)
const pick=(id,text,multiple=false)=>`<button class="outline wide" id="${id}-pick">${text}</button>
  <input id="${id}" aria-label="${text}" type="file" accept=".json" style="display:none" ${multiple?'multiple':''}>`
const feedback='<div id="file-state" role="status"></div>'
const guidance=`<p class="smallcap">File transfers can reveal the sender and timing. Use test data only. Never include a name or invitation in a report.</p>`

function setState(text,kind='success'){
  const field=$('file-state')
  if(!field)return
  field.className=kind
  field.textContent=text
}
async function read(file,cap=8192){
  requireThat(file && file.size<=cap,'Invalid file size')
  return JSON.parse(await file.text())
}
function input(id,handler){
  $(id+'-pick').onclick=()=>$(id).click()
  $(id).onchange=async e=>{
    const files=[...e.target.files]
    e.target.value=''
    if(files.length) await handler(files)
  }
}

// The moderator retains the invitation list. No invitation secret in a response.
export function collectFiles({show,api,id,links,refresh}){
  const joining=!!links
  const title=joining?'Import enrollments':'Import reports'
  show(title,`<p>${joining?'Give one invite to each participant. On their own copy of Canary, they choose “Use a separate device” and return an enrollment file.':'Select reports from this locked room. Canary shuffles each batch before adding valid proofs to the log. Return the latest export so participants can check inclusion.'}</p>
    <div class="box"><h3>Room ${id.slice(2,8).toUpperCase()}</h3>
    ${pick('batch','Choose JSON files',true)}<p class="smallcap">Up to 24 files. Each accepted entry is saved immediately.</p></div>
    ${feedback}${guidance}`)
  const state=$('file-state')
  input('batch',async files=>{
    if(files.length>24)return setState('Choose up to 24 files.','alert')
    let accepted=0,duplicate=0,rejected=0
    $('batch-pick').disabled=true
    // Avoid copying the file picker's sort order into the public report log.
    const batch=joining?files:files.map(file=>({file,key:crypto.randomUUID()}))
      .sort((a,b)=>a.key.localeCompare(b.key)).map(pair=>pair.file)
    for(const [i,file] of batch.entries()){
      if(state!==$('file-state') || !state.closest('dialog').open)break
      setState('Verifying file '+(i+1)+' of '+files.length+'…','box')
      try {
        const body=await read(file)
        if(joining){
          exactFields(body,['roomId','seat','member','proof'])
          const invite=links.find(s=>digest(s)===body.seat)
          requireThat(body.roomId===id && invite,'Unknown invitation')
          await api('rooms/'+id+'/enroll',{invite,member:body.member,proof:body.proof})
        } else {
          exactFields(body,['host','proof'])
          await api('rooms/'+id+'/report',body)
        }
        accepted++
      } catch(e) {
        if(e.message==='Duplicate nullifier') duplicate++
        else rejected++
      }
    }
    let text=accepted+' accepted · '+duplicate+(duplicate===1?' duplicate · ':' duplicates · ')+rejected+' rejected'
    try {await refresh()}catch {text+=' · Refresh to confirm inclusion.'; rejected++}
    if(state===$('file-state')){
      setState(text,rejected||duplicate?'alert':'success')
      $('batch-pick').disabled=false
    }
  })
}

// One participant per page. The identity remains inside the worker until reload.
export function portable({show,run,download}){
  let pending=false, enrollment, board, anchor
  const sent=new Map()
  function guarded(fn){
    return async (...args)=>{
      if(pending)return
      pending=true
      try {await fn(...args)}
      catch(e){
        const conflict=e.message==='History conflict with saved receipt'
        setState(conflict?'History conflict. Keep your earlier receipt and compare logs.':
          'Check the invitation, your locked roster and the proof data. No new file was accepted.','alert')
      } finally {pending=false}
    }
  }
  function render(){
    show('Use a separate device',`<p>Run Canary on your own computer. Keep this tab open and do not refresh. Your secret stays here. Send files separately.</p>
      ${!enrollment?`<form id="join-form"><label>Paste your invitation
        <input type="text" id="remote-invite" spellcheck="false" autocomplete="off" maxlength="230" placeholder="http://127.0.0.1:43181/room.html#…" required></label>
        <button class="primary wide">Create enrollment file</button></form>`:`
      <div class="heading"><h3>Room ${enrollment.roomId.slice(2,8).toUpperCase()}</h3>
        <button class="text" id="repeat">Save enrollment again</button></div>
      ${board?'':'<p>Return the enrollment file to the host. Load their export when all seats are filled.</p>'}
      ${pick('load-board','Load room log')}`}
      ${feedback}
      ${board?`<div class="box"><strong>${board.meta.members.length} local passes · ${board.records.length} verified</strong>
        <p class="smallcap">Policy pin · Compare with other participants</p>
        <code class="full-pin">${board.pin}</code>
        <button class="text" id="remote-save">Save receipt</button></div>
        <form id="send-file"><label>Which fictional domain did you see?
        <select id="report-host">${HOSTS.map(h=>`<option>${h}</option>`).join('')}</select></label>
        <button class="primary wide">Save report file</button></form>
        <p class="smallcap">Return just this report file. Load the updated log to check inclusion. A full count reveals that every pass reported.</p>`:''}
      ${guidance}`)
    if(!enrollment){
      $('join-form').onsubmit=e=>{
        e.preventDefault()
        guarded(async()=>{
          const raw=$('remote-invite').value.trim()
          requireThat(/^http:\/\/127\.0\.0\.1:43181\/room\.html#0x[a-f0-9]{64}\/0x[a-f0-9]{64}$/.test(raw),'Invalid link')
          const [roomId,invite]=raw.split('#')[1].split('/')
          requireThat(isId(roomId) && isId(invite),'Invalid invitation')
          setState('Creating your possession proof…','box')
          await run({op:'identity',seed:crypto.getRandomValues(new Uint8Array(32))})
          const join=await run({op:'enroll',roomId,invite})
          enrollment={roomId,seat:digest(invite),member:join.member,proof:join.proof}
          render()
          download('enrollment',enrollment)
        })()
      }
      return
    }
    $('repeat').onclick=()=>download('enrollment',enrollment)
    input('load-board',guarded(async ([file])=>{
      setState('Checking all entries against this pass…','box')
      const next=await read(file,131072)
      requireThat(next.meta.roomId===enrollment.roomId && next.meta.mode===LOCAL &&
        next.meta.members.includes(enrollment.member),'Unexpected roster')
      const result=await run({op:'audit',board:next,anchor})
      board=next
      anchor=result.anchor
      render()
    }))
    if(!board)return
    const included=[...sent.values()].filter(r=>board.records.some(x=>x.host===r.host && x.proof.nullifier===r.proof.nullifier))
    if(sent.size)setState(included.length+' of '+sent.size+' saved reports included. '+(sent.size===included.length?
      'Save this receipt.':'Request the latest log.'),sent.size===included.length?'success':'alert')
    else setState('Your pass is in this locked roster.')
    $('remote-save').onclick=()=>download('receipt',anchor)
    $('send-file').onsubmit=e=>{
      e.preventDefault()
      guarded(async()=>{
        const host=$('report-host').value
        setState('Proving this report on your device…','box')
        if(!sent.has(host))sent.set(host,await run({op:'signal',board,anchor,host}))
        download('report',sent.get(host))
        setState('Report saved. Send it separately, then load the new log.')
      })()
    }
  }
  return ()=>{if(!pending)render()}
}
