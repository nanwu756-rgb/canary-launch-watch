import { chromium } from 'playwright-core'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const origin='http://127.0.0.1:43181'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[], sent=[], members=new Set(),screens='docs/screens/'
await mkdir('.local',{recursive:true})
await mkdir(screens,{recursive:true})
async function open(url=origin,width=1366){
  const context=await browser.newContext({viewport:{width,height:width===390?844:930}})
  const page=await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error' && !m.text().includes('409')) errors.push(m.text().slice(0,120))})
  await context.route('**/*',route=>{
    const req=route.request()
    if (!req.url().startsWith(origin+'/') && !req.url().startsWith('blob:')) {
      errors.push('Unexpected external request');return route.abort()
    }
    if(req.url().endsWith('/report')){
      const payload=req.postDataJSON()
      sent.push({fields:Object.keys(payload).sort(),headers:req.headers()})
    }
    if(req.url().endsWith('/enroll')) members.add(req.postDataJSON().member)
    return route.continue()
  })
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  return page
}
const target=(p,key)=>p.locator('[data-action="'+key+'"]').first()
const click=(p,key)=>target(p,key).click()
async function snap(p,name) {
  await p.screenshot({path:screens+name+'.png',fullPage:true})
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
}
async function save(p,key,file){
  const dl=p.waitForEvent('download')
  await click(p,key)
  await (await dl).saveAs('.local/'+file+'.json')
  return JSON.parse(await readFile('.local/'+file+'.json','utf8'))
}
const visible=(p,text)=>p.getByText(text,{exact:false}).first().waitFor()
let host,people=[]
try {
  host=await open()
  await snap(host,'rooms')
  await click(host,'review')
  await host.locator('#film-run').click()
  await visible(host,'Receipt matches through entry 3')
  await host.locator('#omit-run').click()
  await visible(host,'Omission detected')
  await snap(host,'omission')
  await host.locator('summary').click()
  await host.locator('#room-file').setInputFiles('docs/example/room.json')
  await host.locator('#receipt-file').setInputFiles('docs/example/first-receipt.json')
  await host.locator('#review-files button').click()
  await visible(host,'Receipt matches through entry 1')
  await host.locator('#receipt-file').setInputFiles('docs/example/five-receipt.json')
  await host.locator('#review-files button').click()
  await visible(host,'Verification failed')
  await click(host,'close')
  await click(host,'chain')
  await visible(host,'Altered balance')
  await snap(host,'chain-proof')
  await click(host,'close')
  // The relay still says verified=true. Corrupt the proof nodes, keeping the
  // original amounts and metadata. A client relying on relay flags would pass.
  await host.route('**/api/evidence',async route=>{
    const response=await route.fetch()
    const json=await response.json()
    assert(json.verified && json.blocked)
    json.sample.poolProof.pop()
    await route.fulfill({response,json})
  },{times:1})
  await click(host,'chain')
  await visible(host,'Proof could not be verified')
  await click(host,'close')
  assert.equal(await host.locator('#size').inputValue(),'5')
  await host.locator('#size').selectOption('3')
  await click(host,'create')
  await visible(host,'Open each seat')
  const invites=await host.locator('.seat a[rel="noopener noreferrer"]').evaluateAll(links=>links.map(l=>l.href))
  assert.equal(new Set(invites).size,3)
  for(const [i,url] of invites.entries()){
    const page=await open(url,i===2?390:1280)
    people.push(page)
    await target(page,'enroll').waitFor()
    assert(!page.url().includes(url.split('/').at(-1)))
  }
  await Promise.all(people.map(p=>click(p,'enroll')))
  await Promise.all(people.map(p=>target(p,'signal').waitFor()))
  assert.equal(members.size,3)
  await visible(host,'0 verified')
  console.log('Three independent contexts enrolled. No preloaded reports.')
  await click(people[0],'signal')
  await visible(people[0],'Accepted')
  const first=await save(people[0],'receipt','first')
  assert.equal(first.size,1)
  await click(people[0],'signal')
  await visible(people[0],'Duplicate blocked')
  await Promise.all(people.slice(1).map(p=>click(p,'signal')))
  for(const p of [host,...people]) await visible(p,'3 verified')
  await visible(host,'In review')
  await visible(host,'Full participation')
  const moderatorURL=await host.locator('.inbox-link').getAttribute('href')
  assert.equal(await host.locator('#moderate').getAttribute('href'),moderatorURL)
  assert(moderatorURL.startsWith('/moderator.html#room/'))
  for(const invite of invites) assert(!moderatorURL.includes(invite.split('/').at(-1)))
  const inbox=await open(origin+moderatorURL)
  await visible(inbox,'Shared ROOM')
  await visible(inbox,'3 verified reports')
  await inbox.locator('#refresh').click()
  await inbox.locator('#app:not([inert])').waitFor()
  assert.equal(await inbox.locator('#feedback').innerText(),'')
  await snap(host,'moderator')
  await snap(people[2],'reporter-mobile')
  const board=await save(host,'export','room')
  const receipt=await save(host,'receipt','last')
  assert.equal(receipt.size,3)
  assert.equal(board.records.length,3)
  assert.equal(new Set(board.records.map(r=>r.proof.nullifier)).size,3)
  assert.deepEqual(board.meta.members,[...members].sort())
  for(const t of sent) {
    assert.deepEqual(t.fields,['host','proof'])
    assert(!t.headers.cookie && !t.headers.authorization && !t.headers.referer)
  }
  assert.equal(sent.length,4)
  const log=JSON.stringify(board)
  for(const link of invites) assert(!log.includes(link.split('/').at(-1)))
  assert.doesNotMatch(log,/privateKey|secretScalar|siblings|signature|inviteHash|accountTag/)
  await people[0].reload()
  await visible(people[0],'3 verified')
  await click(people[0],'verify')
  await visible(people[0],'Every entry verified')
  const audit=name=>JSON.parse(execFileSync(process.execPath,['scripts/audit-room.js','.local/room.json','.local/'+name+'.json'],{encoding:'utf8'}))
  assert.equal(audit('first').verifiedPrefix,1)
  console.log(audit('last'))
  await host.setViewportSize({width:360,height:820})
  await snap(host,'moderator-mobile')
  await host.goto(origin)
  await snap(host,'rooms-mobile')
  assert.deepEqual(errors,[])
  const results={clients:3,observers:1,distinctCommitments:members.size,submissionRequests:sent.length,
    reportFields:sent[0].fields,accepted:board.records.length,replayBlocked:true,verifiedInAllContexts:true,
    crossOriginRequests:0,firstReceiptPrefix:1,latestReceiptPrefix:receipt.size}
  await writeFile('.local/rooms-result.json',JSON.stringify(results,null,2))
  console.log('Browser room checks passed',results)
} catch(e){
  console.error(errors)
  for (const [i,p] of [host,...people].entries()) if(p) {
    console.log(i, (await p.locator('main').innerText()).slice(0,800))
    await p.screenshot({path:'.local/failed'+i+'.png',fullPage:true})
  }
  throw e
} finally { await browser.close() }
