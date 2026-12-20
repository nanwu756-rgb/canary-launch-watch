import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'

const main='http://127.0.0.1:43181', solo='http://127.0.0.1:43179'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[], pages=[]
await mkdir('.local',{recursive:true})
async function open(host,width){
  const origin=host?main:solo
  const context=await browser.newContext({viewport:{width,height:960}})
  const p=await context.newPage()
  pages.push(p)
  p.setDefaultTimeout(20000)
  p.on('pageerror',err=>errors.push(err.message))
  await context.route('**/*',route=>{
    const req=route.request()
    if(!req.url().startsWith('blob:') && (!req.url().startsWith(origin+'/') ||
       !host && (req.method()!=='GET' || req.url().startsWith(origin+'/api/')))){
      errors.push('Unexpected request');return route.abort()
    }
    return route.continue()
  })
  await p.goto(origin+'/room.html')
  return p
}
const click=(p,key)=>p.locator('[data-action="'+key+'"]').first().click()
const visible=(p,msg)=>p.getByText(msg,{exact:false}).first().waitFor()
async function grab(p,fn){
  const promise=p.waitForEvent('download')
  await fn()
  const download=await promise
  const bytes=[]
  for await(const buf of await download.createReadStream())bytes.push(buf)
  return JSON.parse(Buffer.concat(bytes).toString('utf8'))
}
async function load(p,selector,...values){
  await p.locator(selector).setInputFiles(values.map((v,i)=>({
    name:'sample'+i+'.json', mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))
  })))
}
async function shot(p,name){
  await p.screenshot({path:'docs/screens/'+name+'.png'})
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth && document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth))
}
try {
  const host=await open(true,1366)
  await click(host,'create')
  await visible(host,'Import enrollments')
  const invites=await host.locator('a[rel="noopener noreferrer"]').evaluateAll(links=>links.map(l=>l.href))
  assert.equal(invites.length,5)
  const seats=[]
  for(let i=0;i<5;i++)seats.push(await open(false,i===1?390:1280))
  await click(seats[0],'chain')
  await visible(seats[0],'Browser verified the paths')
  await click(seats[0],'close')
  const joins=[]
  for (const [i,page] of seats.entries()){
    await click(page,'portable')
    await page.fill('#remote-invite',invites[i])
    const proof=await grab(page,()=>page.click('#join-form button'))
    assert.deepEqual(Object.keys(proof).sort(),['member','proof','roomId','seat'])
    assert(!JSON.stringify(proof).includes(invites[i].split('/').pop()))
    joins.push(proof)
  }
  assert.equal(new Set(joins.map(j=>j.member)).size,5)
  await click(host,'import-joins')
  const invalid={...joins[0],seat:joins[1].seat}
  await load(host,'#batch',invalid,...joins)
  await visible(host,'5 accepted · 0 duplicates · 1 rejected')
  await click(host,'close')
  await visible(host,'0 verified')
  const initial=await grab(host,()=>click(host,'export'))
  for (const page of seats){
    await load(page,'#load-board',initial)
    await visible(page,'Your pass is in this locked roster')
    assert.equal(await page.locator('.full-pin').innerText(),initial.pin)
  }
  await shot(seats[1],'device-mobile')
  const reports=[]
  for (const page of seats.slice(0,3)){
    const record=await grab(page,()=>page.click('#send-file button'))
    assert.deepEqual(Object.keys(record).sort(),['host','proof'])
    reports.push(record)
  }
  await click(host,'import-reports')
  await load(host,'#batch',reports[0],reports[0],{...reports[1],host:'fin-rewards.example'},reports[2],reports[1])
  await visible(host,'3 accepted · 1 duplicate · 1 rejected')
  await click(host,'close')
  await visible(host,'In review')
  const final=await grab(host,()=>click(host,'export'))
  assert.equal(final.records.length,3)
  for (const [i,page] of seats.entries()){
    await load(page,'#load-board',final)
    await visible(page,i<3?'1 of 1 saved reports included':'Your pass is in this locked roster')
    await visible(page,'3 verified')
  }
  await shot(seats[0],'device')
  const receipt=await grab(seats[0],()=>seats[0].click('#remote-save'))
  assert.equal(receipt.size,3)
  assert.equal(receipt.head,final.head)
  await load(seats[0],'#load-board',initial)
  await visible(seats[0],'History conflict')
  await writeFile('.local/portable-log.json',JSON.stringify(final,null,2))
  await writeFile('.local/portable-receipt.json',JSON.stringify(receipt,null,2))
  const audit=JSON.parse(execFileSync(process.execPath,['scripts/audit-room.js','.local/portable-log.json','.local/portable-receipt.json'],{encoding:'utf8'}))
  assert.equal(audit.verified,3)
  assert.equal(audit.replayedLocalSupply,5)
  assert.equal(audit.verifiedPrefix,3)
  assert.deepEqual(errors,[])
  console.log('File exchange passed. Five static clients, no API calls from participants, three proofs, two silent, invalid enrollment, duplicate, wrong domain and rollback rejected. Both verifier engines passed.')
} catch(e){
  console.error(errors)
  for(const p of pages)console.log((await p.locator('dialog').innerText()).slice(-240))
  throw e
} finally {await browser.close()}
