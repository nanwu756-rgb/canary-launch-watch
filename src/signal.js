// SPDX-License-Identifier: GPL-3.0-only
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import './signal.css'
import './signal-element.js'
import {createElement,ArrowRight,ArrowUpRight,Blocks,CodeXml,Coins,Download,Fingerprint,FolderOpen,
  Layers,LockKeyhole,PanelsTopLeft,ShieldCheck,ChevronRight,X} from 'lucide'
import pins from '../docs/example/signal-pins.json'
import review from '../docs/example/signal-review.json'
import hold from '../docs/example/signal-hold.json'
import {compareCards} from './quorum.js'
import {openModerator} from './receipt-transfer.js'
import {compareView,publicFile} from './compare-view.js'
import {diagnose} from './signal-drills.js'
import {contextFor} from './launch-signal.js'
import {launchCheckpoint} from './launch-proof.js'
import {anchor,chain} from './bsc-example.js'
import {reference,isId} from './room-policy.js'
import {requireThat} from './policy.js'
const icons={ArrowUpRight,ArrowRight,Blocks,CodeXml,Coins,Download,Fingerprint,FolderOpen,Layers,
  LockKeyhole,PanelsTopLeft,ShieldCheck,ChevronRight,X}
const icon=(name,size=17)=>createElement(icons[name],{width:size,height:size,'aria-hidden':true,'stroke-width':1.9})
const $=id=>document.getElementById(id)
for(const node of document.querySelectorAll('[data-icon]'))node.append(icon(node.dataset.icon,node.closest('#path,.stamp')?21:16))
for(const node of document.querySelectorAll('#path button'))node.append(icon('ChevronRight'))
const modal=$('panel')
const badge=$('signal')
const pretty=x=>x.slice(0,10)+'…'+x.slice(-8)
const buttons=['start','review','hold','import','compare','tamper','swap','repeat','split','data','download','roster','votes','handoff']
let active,busy=false,task,cancel
function bind(id,handler){$(id).onclick=handler}
function show(title,html){
  modal.innerHTML=`<div class="heading"><h2 id="title"></h2><button id="close" aria-label="Close" class="close"></button></div>`+html
  $('title').textContent=title
  $('close').append(icon('X'))
  bind('close',()=>modal.close())
  if(!modal.open)modal.showModal()
}
modal.addEventListener('close',()=>{task?.terminate();task=undefined})
function save(data,file){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)+'\n'],{type:'application/json'}))
  a.download='Canary-'+file+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
function finding(message,good=false){
  $('finding').className=good?'good':''
  $('finding').textContent=message
}
function lock(on){
  busy=on
  for(const key of buttons)$(key).disabled=on||(!active&&!['start','review','hold','import','compare','split'].includes(key))
  $('path').setAttribute('aria-busy',String(on))
}
function status(text,bad=false){
  $('status').textContent=text
  $('status').dataset.bad=String(bad)
}
function select(name){
  cancel?.()
  $('reveal').hidden=true
  $('transfer').textContent=''
  $('inbox').href='/moderator.html#field'
  $('inbox').title='Open a separate five-credential sample'
  for(const key of ['review','hold'])$(key).setAttribute('aria-pressed',String(name===key))
  for(const btn of document.querySelectorAll('#trials button'))btn.classList.remove('on')
}
function toModerator(){
  if(busy||!active?.receipt)return
  cancel?.()
  $('transfer').textContent='Waiting for the moderator tab…'
  const {pin,receipt}=active
  cancel=openModerator({pin,receipt},message=>{$('transfer').textContent=message})
}
bind('handoff',toModerator)
bind('inbox',e=>{
  if(active?.receipt||busy){e.preventDefault();toModerator()}
})
function reveal(receipt,card){
  const count=receipt.log.actions.filter(x=>x.choice==='report').length
  const reports=card.outcome==='review'
  const dot=kind=>'<i class="'+kind+'"></i>'
  $('inside').textContent=count+' report'+(count===1?'':'s')+' · '+(5-count)+(count===4?' pass':' passes')
  $('outside').textContent=reports?'3 reports · 2 withheld':'3 passes · 2 withheld'
  $('full-dots').innerHTML=dot('report').repeat(count)+dot('pass').repeat(5-count)
  $('card-dots').innerHTML=dot(reports?'report':'pass').repeat(3)+dot('sealed').repeat(2)
  $('reveal').hidden=false
  $('inbox').href='#reveal'
  $('inbox').title='Verify this round in a new tab'
  $('reveal').scrollIntoView({block:'nearest'})
}
async function openCard(card,pin,source,receipt){
  if(busy)return
  lock(true)
  active=undefined
  select(source)
  $('source').textContent=source==='new'?'New simulation · One computer':source==='file'?'Imported · Bench only':'Synthetic votes · One computer'
  $('pin').textContent='Checking the roster pin…'
  status('Verifying…')
  finding('Checking the launch and all 13 proofs locally…')
  const result=await badge.check(contextFor(pin),card)
  if(['review','hold'].includes(result.state)){
    active={card,pin,receipt}
    if(receipt)reveal(receipt,card)
    status('Verified locally')
    $('pin').textContent='Roster pin · '+pretty(pin)
    finding(receipt?'New round verified. Inspect data to compare the two exports.':'Try changing the evidence. Each test runs locally.')
  }else{
    status(result.state==='conflict'?'Conflict':'Rejected',true)
    $('pin').textContent='No active signal'
    finding(result.state==='conflict'?'Two majorities disagree. This roster stays blocked in this tab.':'No verdict. Check the file, independent roster pin and launch.')
  }
  lock(false)
}
bind('review',()=>openCard(review,pins.review,'review'))
bind('hold',()=>openCard(hold,pins.hold,'hold'))
bind('download',()=>save(active.card,'proof-card'))
function explain(){
  show('What can someone infer?',`<h3>On the token page</h3><p>The reader learns the fictional domain, a five-credential roster and three anonymous proofs for the same choice. The card omits the two remaining choices, the full tally and timestamps. It can be linked to other copies through proof identifiers.</p>
    <h3>Inside the group</h3><p>The full receipt contains all five choices and confirmation proofs. Sharing that file discloses the count. In the generator, one computer controls all five credentials and knows the choices. In a group, collaboration or outside information may identify a voter.</p>
    <h3>What the host can see</h3><p>Files and votes stay in your browser. A host can see your IP address, request times and which pages and proving files you load. Anyone can reuse the test invitation. Check the roster pin through a separate trusted channel.</p>
    <h3>Limits of the check</h3><p>A card cannot prove attendance, ownership of the reference token, complete delivery or a truthful allegation. A hidden second card can go undetected. Comparing cards can expose more decisions. Reloading clears the conflict history.</p>`)
}
bind('privacy',explain);bind('limits',explain)
function explainLaunch(){
  const c=launchCheckpoint
  show('Verify the launch',`<p>Canary checks the TokenCreated event in MORE’s OpenFour fork against a saved BSC testnet receipt root. The node path proves inclusion relative to this trusted checkpoint. It cannot verify consensus.</p>
  <dl><dt>Block ${c.height} · Transaction index ${c.transactionIndex} · Receipt log ${c.receiptLogIndex}</dt><dd>${c.root}</dd>
  <dt>Emitter · OpenFour Core</dt><dd>${reference.core}</dd>
  <dt>Token · Preset ${reference.presetId}</dt><dd>${reference.token}</dd></dl>
  <button class="primary" id="proof-test">Change one bit in the vault address</button><p id="res" role="status"></p>`)
  bind('proof-test',async()=>{
    $('proof-test').disabled=true
    const el=$('res')
    try{await challenge('tamper');el.textContent=messages.tamper}catch{el.textContent='Check did not complete.'}
  })
}
bind('token',explainLaunch);bind('launch',explainLaunch)
bind('watch',()=>show('What did WATCH authorize?',`<p>The five non-transferable WATCH units are held by contract seats under one operator. They authorize a bench invitation. The five new credentials receive no coins.</p>
  <dl><dt>WATCH contract on chain 97</dt><dd>${chain.contract}</dd><dt>BSC state root at block ${anchor.height}</dt><dd>${anchor.stateRoot}</dd></dl>
  <p>The verifier checks seven accounts, five balances, five credential commitments and the expected code hashes against this state root. The checkpoint is trusted.</p><a href="/pilot.html#bsc">Inspect the original WATCH deployment ↗</a>`))
bind('roster',()=>show('Pin the roster independently',`<p>Compare this full fingerprint through another trusted channel. It fixes this session and five fresh commitments. A proof card cannot pick the expected roster for you.</p>
  <dl><dt>Roster pin</dt><dd id="full-pin">${active.pin}</dd></dl><p>The two saved cases use distinct synthetic rosters with pins bundled for demonstration. A new round gets a fresh pin.</p>`))
bind('votes',()=>show('Why show three?',`<p>In a five-credential group, three proofs supporting the same choice establish a majority. A review card is consistent with three, four or five reports. A hold card is consistent with zero, one or two reports.</p>
  <p>The issuer checks a complete receipt and picks three matching proofs. Exporting the same receipt again gives the same subset. The public reader can verify those three. It cannot tell whether the issuer really collected a complete receipt.</p>
  <p>No proof means no verdict. Passing does not mean the link is safe.</p>`))
bind('integration',()=>show('Use the component',`<p>This is a working Web Component for a developer-controlled token page. The preview uses MORE’s test fork. No hosted Boost page was modified.</p>
  <pre>&lt;canary-signal&gt;&lt;/canary-signal&gt;

// In your module, with the local build assets
import '/assets/canary-signal.js'
const el = document.querySelector('canary-signal')
await el.check({ chainId: 97, core, token, presetId, pin }, card)</pre>
  <p>Resolve Core, token and preset from the page’s trusted configuration. Compare a separate roster pin. Only this one launch is supported. Keep the same element to flag conflicting outcomes.</p>`))
bind('data',()=>{
  const {card,pin,receipt}=active
  show('What leaves the group?',`<div class="line">Proof card <strong>13 proofs · 3 choices</strong></div>
  <p>Five sponsorship proofs, five enrollments and three matching decisions. No fields for the exact count, the remaining votes or the confirmation log.</p>
  <dl><dt>Separate roster pin</dt><dd>${pin}</dd></dl>
  <details><summary>View the actual public JSON</summary><pre id="raw"></pre></details>
  <h3>Full group receipt</h3>
  ${receipt?`<div class="line">Private · 20 proofs <strong>${receipt.log.actions.filter(a=>a.choice==='report').length} of 5 reported</strong></div>
  <p>Keep this file inside the group. It includes all five choices and five confirmations. The moderator can verify it separately.</p>
  <button id="private" class="outline">Save private test receipt</button>`:
  '<p>Withheld. No complete log is packaged for this roster. Run a private round to see both files.</p>'}`)
  $('raw').textContent=JSON.stringify(card,null,2)
  if(receipt)bind('private',()=>save(receipt,'group-receipt'))
})
const messages={
  tamper:'Rejected. One bit changed in the launch vault address. The receipt no longer matches the pinned root.',
  swap:'Rejected. The same proofs cannot be used on the WATCH token page. The launch address is different.',
  repeat:'Rejected. Repeating one valid proof cannot provide a third credential.'
}
const challenge=kind=>diagnose(kind,active)
for(const key of Object.keys(messages))bind(key,async()=>{
  if(!active||busy)return
  lock(true)
  for(const b of document.querySelectorAll('#trials button'))b.classList.toggle('on',b.id===key)
  finding('Checking a changed copy…')
  try{await challenge(key);finding(messages[key],true)}catch{finding('Check failed. Inspect evidence before use.')}
  finally{lock(false)}
})
bind('compare',()=>compareView(show,save,displayPair))
async function displayPair(left,right,pin,result,drill=false){
  if(busy&&!drill)return
  lock(true)
  select('')
  if(drill)$('split').classList.add('on')
  active=undefined
  $('source').textContent=drill?'Conflict drill · Separate synthetic roster':'Two public cards · Same roster'
  $('pin').textContent='Roster pin · '+pretty(pin)
  finding('Checking both cards against the launch and the same roster…')
  status('Comparing…')
  try{
    const page=contextFor(pin)
    // Queue both checks before drawing either verdict. Only the last state
    // becomes visible and the same element remembers earlier conflicts.
    const [a,b]=await Promise.all([badge.check(page,left),badge.check(page,right)])
    requireThat(a.state!=='unknown'&&b.state!=='unknown','No comparison')
    if(b.state==='conflict'){
      status('Conflict',true)
      finding(result.conflict?
        'Opposing majorities. '+result.overlap+' of 3 decision IDs overlap. This roster stays blocked in this tab. Select a different case to continue.':
        'The cards agree, but this tab has already seen opposing votes for this roster. The verdict stays blocked.',true)
    }else{
      requireThat(!result.conflict&&a.state===b.state,'Inconsistent results')
      active={card:left,pin}
      status('Both verified')
      finding(result.overlap===3?'All 3 decision IDs match. Repeating them adds no votes.':
        'Both cards agree. '+result.overlap+' of 3 decision IDs overlap. Comparing the files reveals more votes. Only card A is shown.',true)
    }
  }catch{
    await badge.check({},null)
    status('No verdict',true)
    finding('Comparison failed. No signal shown.')
  }finally{lock(false)}
}
bind('split',async()=>{
  if(busy)return
  lock(true)
  const hidden=$('signal').style
  hidden.visibility='hidden'
  status('Comparing…')
  finding('Checking two cards from the same five credentials…')
  try{
    const {default:[left,right]}=await import('../docs/example/signal-conflict.json')
    const result=await compareCards(left,right,pins.conflict)
    requireThat(result.conflict&&result.overlap===1,'No conflict')
    await displayPair(left,right,pins.conflict,result,true)
  }catch{
    active=undefined
    select('')
    await badge.check({},null)
    status('No verdict',true)
    finding('Comparison failed. No signal shown.')
  }finally{hidden.visibility='';lock(false)}
})
bind('import',()=>{
  show('Verify a proof card',`<p>Choose a public card for this launch. Obtain the roster pin independently. Files stay in this tab.</p>
    <form id="check"><label>Proof card · JSON up to 24 KiB<input id="file" type="file" accept=".json" required></label>
    <label>Trusted roster pin<input id="trusted" autocomplete="off" placeholder="0x…" spellcheck="false" required></label>
    <p id="error" role="alert"></p><button class="primary">Verify and display</button></form>`)
  $('check').onsubmit=async e=>{
    e.preventDefault()
    const form=e.currentTarget
    const file=$('file').files[0],pin=$('trusted').value.trim()
    try{
      requireThat(file&&file.size<=24576&&isId(pin),'Bad input')
      const card=await publicFile(file)
      if(!modal.open||!form.isConnected)return
      modal.close()
      await openCard(card,pin,'file')
    }catch{if(form.isConnected)$('error').textContent='Use a small JSON proof card and the full 66-character pin.'}
  }
})
bind('start',()=>{
  show('Run a private round',`<p>Simulate five credentials in a disposable browser worker. Pick the number that saw the fictional link. The rest pass. This tab knows every choice.</p>
  <label>Simulated reports<select id="count">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${n===4?'selected':''}>${n} report${n===1?'':'s'} · ${5-n} pass</option>`).join('')}</select></label>
  <button class="primary" id="generate">Generate proofs locally</button>
  <progress id="progress" value="0" max="15" hidden></progress><p id="phase" role="status">Uses saved WATCH sponsorship and local proving files. No wallet or API.</p>`)
  $('progress').style.display='none'
  bind('generate',()=>{
    const count=Number($('count').value)
    $('count').disabled=$('generate').disabled=true
    $('progress').style.display='block'
    $('progress').hidden=false
    $('phase').textContent='Creating five new credentials…'
    const worker=new Worker(new URL('./signal-worker.js',import.meta.url),{type:'module'})
    task=worker
    const fail=()=>{
      if(!modal.open||task!==worker)return
      worker.terminate()
      task=undefined
      $('phase').textContent='Could not finish. Check local proving files and try again.'
      $('count').disabled=$('generate').disabled=false
    }
    worker.onerror=fail
    worker.onmessage=({data})=>{
      if(!modal.open||task!==worker)return
      if(data.step){
        $('progress').value=data.step
        $('phase').textContent=data.step<5?'Enrolling credentials…':data.step<10?'Proving choices…':data.step<15?'Checking inclusion and confirming…':'Verifying the full receipt and selecting three proofs…'
      }else if(data.result){
        const {card,pin,receipt}=data.result
        task=undefined
        worker.terminate()
        modal.close()
        openCard(card,pin,'new',receipt)
      }else fail()
    }
    worker.postMessage(count)
  })
})
openCard(review,pins.review,'review')
