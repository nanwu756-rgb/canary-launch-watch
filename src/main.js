import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import {
  createElement, ArrowRight, ArrowUpRight, X, RotateCcw, Check, ShieldCheck,
  ChevronRight, Gift, Coins, Droplets, FishSymbol, LockKeyhole, Eye, EyeOff,
  ChevronDown, Radio, Download, FileCheck2, FlaskConical, Fingerprint,
  BellRing, CircleCheck, Copy, CircleHelp, LoaderCircle, FileUp,
  ShieldAlert, Ticket, Users, Microscope, Shield, ListChecks
} from 'lucide'
import { HOSTS, THRESHOLD, SIZE, STATEMENT } from './policy.js'
import evidence from '../docs/testnet-read.json'

const $ = id => document.getElementById(id)
const main = $('app')
const modal = $('modal')
const icon = (sym, size = 18) => createElement(sym, {
  width: size, height: size, 'stroke-width': 1.9, 'aria-hidden': 'true'
}).outerHTML
const short = (s, n=8) => s.slice(0, n) + '…' + s.slice(-6)
const spinner = `<span class="spin">${icon(LoaderCircle)}</span>`
const labels = ['Token claim', 'Reward offer', 'Airdrop']
const passes = ['Pass A', 'Pass B', 'Pass C', 'Pass D', 'Non-holder']
let selected = 0, pass = 0, state, failure, progress, receipt, labResult, notice
let worker, pending
const host = () => HOSTS[selected]
const records = () => state?.board.records || []
const count = name => records().filter(r => r.host === name).length
const tab = () => ['#proofs', '#privacy'].includes(location.hash) ? location.hash : '#watch'
const fmt = obj => JSON.stringify(obj, null, 2)
const act = (label, name, cls='text', disabled=false) =>
  `<button class="${cls}" data-act="${name}" ${disabled?'disabled':''}>${label}</button>`

function toast(text) {
  $('toast').textContent = text
  $('toast').classList.add('show')
  clearTimeout(notice)
  notice = setTimeout(() => $('toast').classList.remove('show'), 3200)
}

function show(title, html) {
  modal.innerHTML = `<div class="heading"><h2 id="dialogTitle">${title}</h2><button data-act="close" class="close" aria-label="Close">${icon(X,22)}</button></div>${html}`
  modal.showModal()
}

function request(payload) {
  if (pending) return Promise.reject(Error('Busy'))
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }
    worker.postMessage(payload)
  })
}

async function start() {
  document.querySelector('.reset').innerHTML = icon(RotateCcw, 17)
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({data}) => {
    if (data.ok) pending.resolve(data.result)
    else pending.reject(new Error(data.message))
    pending = null
  }
  worker.onerror = () => {
    pending?.reject(Error('Proof worker unavailable'))
    pending = null
  }
  progress = 'Preparing local proofs'
  render()
  try { state = await request({ op: 'start' }) }
  catch (e) { console.error(e); failure = 'Could not prepare local proofs. Check the bundled files and reload.' }
  progress = ''
  render()
}

function watch() {
  const n = count(host())
  const review = n >= THRESHOLD
  const busy = !state || !!progress
  const status = review ? 'In review queue' : 'Monitoring'
  const row = (domain, i) => {
    const num = count(domain)
    const active = selected === i
    return `<button class="row ${active?'active':''}" data-act="row-${i}" aria-pressed="${active}">
      <span class="type t${i}">${icon([Gift,Coins,Droplets][i],22)}</span>
      <span class="description"><strong>${domain}</strong><small>${labels[i]}</small></span>
      <span class="score ${num>=3?'flag':''}">${num>=3?icon(BellRing,15):icon(Users,15)} ${state?num:'–'}${num>3?'':'/3'}</span>
      ${icon(ChevronRight,18)}
    </button>`
  }
  return `<section class="hero">
    <div class="hero-copy"><div class="eyebrow">${icon(Radio,17)} PRIVATE LINK WATCH</div>
    <h1>Spot a suspicious link?</h1>
    <p>Tell other holders what you’ve seen without revealing your wallet.</p>
    ${act('How it works '+icon(ArrowUpRight,16),'how')}</div>
  </section>
  <div class="launch">
    <div class="token"><span class="fish">${icon(FishSymbol,24)}</span><strong>Moonfin</strong><small>$FIN</small></div>
    <span class="sep"></span><span class="platform">OpenFour <b>·</b> BSC testnet simulation</span>
    ${act('Launch details '+icon(ArrowUpRight,16), 'launch','text', !state)}
  </div>
  <section class="grid">
    <div class="links">
      <div class="heading"><h2>Link watchlist <em>3</em></h2>${act('Sightings '+icon(CircleHelp,15),'threshold')}</div>
      <div class="rows">${HOSTS.map(row).join('')}</div>
      <div class="note">${icon(Shield,16)} All domains are fictional and cannot be opened here.</div>
    </div>
    <div class="card report">
      <div class="heading">
        <div class="eyebrow">${icon(LockKeyhole,15)} PRIVATE REPORT</div>
        <label class="pass">${icon(Ticket,17)}<select id="pass" aria-label="Demo credential" ${busy?'disabled':''}>
          ${passes.map((s,i)=>`<option value="${i}" ${i===pass?'selected':''}>${s}</option>`).join('')}
        </select>${icon(ChevronDown,14)}</label>
      </div>
      <h2>${host()}</h2>
      <p class="question">Did you receive this link as a Moonfin claim offer?</p>
      <div class="meter ${review?'review':''}">
        <span>${state?n:'–'} ${n>3?'sightings':'of 3 sightings'}</span><span>${review?icon(BellRing,15):''}${status}</span>
        <div>${[0,1,2].map(i=>`<i class="${i<n?'full':''}"></i>`).join('')}</div>
      </div>
      ${review?act(icon(BellRing,15)+' Open review brief','brief','text brief'):''}
      ${failure?`<div class="alert" role="alert">${icon(ShieldAlert)}<span>${failure}</span></div>`:''}
      ${receipt?`<div class="receipt" role="status">${icon(CircleCheck)}<span>Verified · ${receipt.ms} ms</span>${act('View proof '+icon(ArrowUpRight,15),'receipt')}</div>`:''}
      ${act(progress?spinner+progress:icon(Fingerprint,21)+(receipt?'Try reporting again':'I saw this link')+icon(ArrowRight,18), 'submit','primary wide',busy)}
      <div class="note center">${review?'For moderator review only. Harm is unconfirmed.':pass===4?'Test rejection with an ineligible credential.': icon(ShieldCheck,16)+'One sighting per pass, per link, per round.'}</div>
    </div>
  </section>`
}

function lab() {
  if (!state) return `<div class="empty">${failure || spinner+' Preparing local proofs…'}</div>`
  return `<section class="page-head">
    <div class="eyebrow">${icon(Microscope)} INDEPENDENT VERIFICATION</div>
    <h1>Proof lab</h1><p>Recount the watchlist from public data. All checks run on this device.</p>
  </section>
  <div class="grid lab">
    <div class="card">
      <div class="heading"><h2>Public log <em>${records().length}</em></h2>
        ${act(icon(Download,16)+' Export JSON','export','outline')}</div>
      <p class="muted">Every row contains a domain and a Semaphore proof. Open a row to inspect the public inputs.</p>
      <div class="ledger">${records().map(({host, proof}, i)=>`<button data-act="record-${i}">
        ${icon(ShieldCheck,21)}<span><strong>${host}</strong><small>Nullifier <code>${short(proof.nullifier)}</code></small></span>${icon(ChevronRight,17)}
      </button>`).join('')}</div>
      <div class="key">Policy pin <code>${short(state.pin)}</code>${act(icon(Copy,15)+' Copy','pin')}</div>
      <div class="key">Log digest <code>${short(state.hash)}</code>${act(icon(Copy,15)+' Copy','hash')}</div>
    </div>
    <div class="card">
      <h2>Verify the count</h2>
      <p class="muted">Rebuild the group, match the launch and domain, verify each proof and reject repeated nullifiers.</p>
      ${act(icon(ListChecks,20)+' Verify all '+records().length+' proofs','audit','primary wide',!!progress)}
      ${act(icon(FlaskConical,18)+' Test replay & tampering','challenge','outline wide',!!progress)}
      ${progress?`<div class="empty">${spinner} ${progress}…</div>`:(labResult || '')}
      <div class="divider"></div>
      <h3>Check an exported log</h3>
      <p class="muted">Compare with a policy pin and log digest saved separately from the original session.</p>
      ${act(icon(FileUp,17)+' Verify a file','import','text',!!progress)}
    </div>
  </div>`
}

function privacy() {
  return `<section class="page-head">
    <div class="eyebrow">${icon(ShieldCheck)} PRIVACY MODEL</div>
    <h1>What leaves your device?</h1>
    <p>Reports stay in memory. You choose when to copy or download public data.</p>
  </section>
  <section class="privacy">
    <article class="card"><span class="type t0">${icon(EyeOff,22)}</span><h2>Kept out of the log</h2>
    <p>The reporting pass label, identity secret, membership path, balance and holder address. There’s no wallet connection or message upload.</p></article>
    <article class="card"><span class="type t1">${icon(Eye,22)}</span><h2>Visible to reviewers</h2>
    <p>The simulated launch, all 32 commitments, the domain and sighting, the proof, its scope and a one-use identifier called a nullifier. Order and counts are public.</p></article>
    <article class="card"><span class="type t2">${icon(ShieldAlert,22)}</span><h2>Still at risk</h2>
    <p>A rare link, timing or a small group can identify a reporter. A future relay could log IPs. Coordinated passes can file false reports. Three is a review rule, never a safety verdict.</p></article>
  </section>
  <section class="card explain"><h2>Who has to be trusted?</h2>
  <p>Anyone with the public log and a trusted policy pin can check membership and uniqueness. A separately saved log digest detects edits or omissions relative to that copy. Verifiers cannot prove the sighting happened or that passes belong to different people.</p>
  <p>The browser simulates enrollment and holds every test identity. Only passes A–D are interactive, and the three seeded sightings are scripted. The 32 leaves do not represent 32 independent people. A compromised device can expose them. A live issuer would learn enrollment details and could add fake members. A real launch needs independent snapshot checks and an auditable issuer.</p>
  <a class="text" href="#proofs">Inspect public proofs ${icon(ArrowRight,16)}</a></section>`
}

function render() {
  const name = tab()
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === name) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  main.innerHTML = name==='#proofs'? lab() : name==='#privacy'? privacy() : watch()
}

function showRecord(r) {
  show('Public proof', `<p><strong>${r.host}</strong></p>
    <blockquote>${STATEMENT}</blockquote>
    <p>The proof binds this statement to the selected domain and group. A second proof from the same pass for this link has the same nullifier.</p>
    <pre id="details"></pre><a class="text" href="#proofs" data-act="close">Open proof lab ${icon(ArrowRight,16)}</a>`)
  $('details').textContent = fmt(r)
}
function launch() {
  const l = state.launch
  show('Launch details', `<h3>Simulated · ${l.name} ($${l.symbol})</h3>
    <p>Canary decodes a synthetic OpenFour <code>TokenCreated</code> event. The proof scope binds this exact launch, the holder group, round 1 and the domain.</p>
    <dl><dt>Test token</dt><dd>${l.token}</dd><dt>Group root · 32 simulated holders</dt><dd>${state.root}</dd></dl>
    <h3>Read-only · BSC testnet ${evidence.chainId}</h3>
    <p>Saved configuration check on ${evidence.blockTime.slice(0,10)}, block ${evidence.blockNumber}. The registry pointed to this Core and the Bonding V1 preset was active.</p>
    <dl><dt>OpenFour Core</dt><dd>${evidence.core}</dd><dt>Preset ID</dt><dd>${evidence.presetId}</dd></dl>
    <p class="muted">The check confirms the contract configuration only. No live token, wallet or transaction is used.</p>`)
}

function fileDialog() {
  show('Verify a saved log', `<p>Supply the original pin and digest from a trusted copy. This file stays in the browser.</p>
    <form id="fileForm">
    <label>Policy pin<input id="expected" required pattern="0x[0-9a-f]{64}" value="${state.pin}"></label>
    <label>Log digest<input id="logHash" required pattern="0x[0-9a-f]{64}" value="${state.hash}"></label>
    <label>Public log · JSON, up to 256 KiB<input id="file" type="file" accept=".json" required></label>
    <button class="primary wide" type="submit">${icon(FileCheck2)} Verify file</button>
    <div id="out" role="status"></div></form>`)
  $('fileForm').onsubmit = async e => {
    e.preventDefault()
    const f = $('file').files[0], out = $('out'), trigger = e.submitter
    const expected = $('expected').value, hash = $('logHash').value
    trigger.disabled = true
    out.textContent = 'Checking…'
    try {
      if (f.size > 262144) throw Error()
      const result = await request({ op:'audit', bundle: JSON.parse(await f.text()), pin:expected })
      if (result.digest !== hash) throw Error()
      out.textContent = 'Verified · '+result.verified+' proofs · '+result.review.length+' domains for review.'
    } catch { out.textContent = 'Rejected. Check the file, policy pin, log digest and proofs.' }
    trigger.disabled = false
  }
}

async function submit() {
  if (pending || progress) return
  $('toast').classList.remove('show')
  const index = pass===4 ? SIZE : pass
  const domain = host()
  failure = receipt = labResult = null
  progress = 'Generating private proof'
  render()
  const t = performance.now()
  try {
    state = await request({op:'submit', index, host:domain})
    if (domain === host()) receipt = { record: records().at(-1), ms: Math.round(performance.now()-t) }
    toast(count(domain)===3?'Three sightings · Queued for local review':'Verified sighting added')
  } catch(e) {
    failure = ({
      'Duplicate nullifier':'Duplicate blocked. This pass has already reported this link.',
      'Not in the holder snapshot':'Ineligible pass. Only snapshot members can report.'
    })[e.message] || 'Proof rejected. No change to the count.'
  }
  progress = ''
  render()
}

async function verify(op) {
  progress = 'Verifying locally'
  render()
  try {
    const r = await request({op, bundle:state.board, pin:state.pin})
    labResult = op==='challenge' ?
      `<div class="results"><strong>${icon(ShieldCheck)} Both attempts blocked</strong><p>Replay · Duplicate nullifier</p><p>Swapped proof · Invalid proof</p><small>Original log unchanged.</small></div>` :
      `<div class="results"><strong>${icon(CircleCheck)} ${r.verified} valid · 0 repeats</strong>${HOSTS.map(h=>`<p>${h} · ${r.counts[h]}${r.review.includes(h)?' · Review':''}</p>`).join('')}</div>`
  } catch { labResult = '<div class="alert">Verification failed. Do not rely on these counts.</div>' }
  progress = ''
  render()
}

document.addEventListener('click', async e => {
  const name = e.target.closest('[data-act]')?.dataset.act
  if (!name) return
  if (name.startsWith('row-') && !progress) {
    selected = Number(name.slice(4))
    receipt = failure = null
    render()
    if (window.matchMedia('(max-width: 760px)').matches) main.querySelector('.report').scrollIntoView({block:'nearest'})
    else main.querySelector('[data-act="'+name+'"]').focus({preventScroll:true})
  } else if (name.startsWith('record-')) showRecord(records()[Number(name.slice(7))])
  else if (name==='close') modal.close()
  else if (name==='launch') launch()
  else if (name==='demo') show('Local demo', `<p>Moonfin, its holders and all three domains are fictional. On each load your browser creates 32 fresh credentials and three real Semaphore proofs for sample sightings.</p>
    <p>Try Pass A to reach the review threshold. Repeat it, switch passes or try a non-holder to see the checks. Refreshing clears everything. Save the public log first if you want to verify it later.</p>
    <a class="text" href="#privacy" data-act="close">Explore privacy limits ${icon(ArrowRight,16)}</a>`)
  else if (name==='how' || name==='threshold') show('How it works', `<h3>1. Pick a link</h3><p>Choose the exact domain you received. This demo uses a fixed list to avoid sharing private paths, tracking codes or screenshots.</p>
    <h3>2. Confirm a sighting</h3><p>Your browser proves you hold one of 32 demo passes. Each pass can count once per domain in this round. The log omits your identity.</p>
    <h3>3. Request a review</h3><p>Three different passes put a link in the local review queue. A moderator still needs to investigate. No site gets blocked or declared safe.</p>
    <a href="#privacy" class="text" data-act="close">See the privacy model ${icon(ArrowRight,16)}</a>`)
  else if (name==='reset') show('Reset this demo?', `<p>This clears the local proofs and creates a fresh group. Export your log first if you want to keep it.</p>${act('Reset demo','confirm','primary wide')}`)
  else if (name==='confirm') location.reload()
  else if (name==='submit') await submit()
  else if (name==='receipt') showRecord(receipt.record)
  else if (name==='export') {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([fmt(state.board)],{type:'application/json'}))
    a.download = 'canary-public-log.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href), 2000)
  } else if (name==='pin' || name==='hash') {
    try { await navigator.clipboard.writeText(state[name]); toast('Copied to clipboard') }
    catch { show('Copy value',`<pre>${state[name]}</pre>`) }
  } else if (name==='brief') reviewBrief()
  else if (name==='save-brief') {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([$('briefText').textContent],{type:'text/plain'}))
    a.download = 'canary-review.txt'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  else if (name==='import') fileDialog()
  else if (name==='audit' || name==='challenge') await verify(name)
})
document.addEventListener('change', e => {
  if(e.target.id==='pass') {
    $('toast').classList.remove('show')
    pass = Number(e.target.value)
    failure = receipt = null
    render()
    $('pass').focus({preventScroll:true})
  }
})
window.addEventListener('hashchange', ()=> { $('toast').classList.remove('show'); modal.close(); render(); window.scrollTo(0,0) })
start()

function reviewBrief() {
  if (count(host()) < THRESHOLD) return
  show('Moderator review', `<p>Review this domain before making any public warning. The threshold counts credentials. A sighting is a claim, and one person can hold several passes.</p>
    <pre id="briefText"></pre>
    ${act(icon(Download,17)+' Save review brief','save-brief','primary wide')}
    <p class="muted">Pair this brief with the JSON from Proof lab. A reviewer should compare both against an independent copy of the pin and digest.</p>`)
  $('briefText').textContent = [
    'CANARY / LOCAL SIMULATION / ROUND 1', 'Status • Needs human review',
    'Launch • Moonfin (FIN) / OpenFour', 'Domain • '+host(),
    'Sightings • '+count(host())+' distinct credentials', 'Review threshold • 3', '',
    'Action • Check against the issuer’s published domain list. Do not open the reported link.',
    'A sighting does not verify harm. No automatic block, publication or enforcement.',
    '', 'Policy pin', state.pin, 'Log digest', state.hash
  ].join('\n')
}
