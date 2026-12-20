// SPDX-License-Identifier: GPL-3.0-only
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {issueCard,compareCards} from '../src/quorum.js'
import {verifyField} from '../src/field.js'
import pins from '../docs/example/signal-pins.json' with {type:'json'}
import sample from '../docs/example/signal-review.json' with {type:'json'}
import pair from '../docs/example/signal-conflict.json' with {type:'json'}
import {contextFor} from '../src/launch-signal.js'
const origin='http://127.0.0.1:43181'
const browser=await chromium.launch({channel:'chrome',headless:true})
const ctx=await browser.newContext({viewport:{width:1366,height:1020}})
const p=await ctx.newPage(),errors=[]
p.setDefaultTimeout(12000)
await ctx.route('**/*',r=>{
  const q=r.request()
  if(q.url().startsWith('blob:')||(q.url().startsWith(origin+'/')&&q.method()==='GET'&&!q.url().includes('/api/')))return r.continue()
  errors.push('outbound request');return r.abort()
})
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
const click=id=>p.click('#'+id)
const wait=mode=>p.waitForSelector('#signal[data-state="'+mode+'"]')
const check=async()=>{
  const width=p.viewportSize().width
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
}
const shot=async name=>{
  await check()
  await p.mouse.move(2,2)
  await p.screenshot({path:'docs/screens/signal'+name+'.png',fullPage:true})
}
async function save(id){
  const pending=p.waitForEvent('download')
  await click(id)
  return JSON.parse(await readFile(await (await pending).path(),'utf8'))
}
async function upload(data,pin){
  await click('import')
  await p.locator('#file').setInputFiles({name:'card.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await p.fill('#trusted',pin)
  await p.locator('#check button').click()
}
try{
  await p.goto(origin+'/signal.html')
  await wait('review')
  await p.evaluate(()=>document.fonts.ready)
  await shot('')
  assert.deepEqual(await save('download'),sample)
  for(const w of [320,375,390,768,801,1024,1280]){
    await p.setViewportSize({width:w,height:900})
    await check()
    if(w===390)await shot('-mobile')
  }
  for(const id of ['launch','watch','roster','votes','privacy','integration']){
    await click(id)
    if(id==='launch'){
      await click('proof-test')
      await p.locator('#res').filter({hasText:'Rejected'}).waitFor()
      await shot('-launch')
    }
    await click('close')
  }
  for(const id of ['tamper','swap','repeat']){
    await click(id)
    await p.waitForSelector('#finding.good')
    assert.match(await p.locator('#finding').textContent(),/^Rejected/)
  }
  await click('hold')
  await wait('hold')
  await upload(sample,pins.hold)
  await wait('unknown')
  assert(await p.isDisabled('#download'))
  await upload(sample,pins.review)
  await wait('review')
  await click('split')
  await wait('conflict')
  await p.waitForSelector('#finding.good')
  assert(await p.isDisabled('#download'))
  await shot('-conflict')
  await upload(pair[0],pins.conflict)
  await wait('conflict')
  assert(await p.isDisabled('#data'))
  await click('review')
  await wait('review')
  console.log('Examples, external pins, conflict latch, launch, duplicate, token swap passed')
  await click('start')
  await p.selectOption('#count','4')
  await click('generate')
  await p.waitForSelector('#source:text("New simulation")',{timeout:65000})
  await wait('review')
  const card=await save('download')
  await click('data')
  await shot('-private')
  const receipt=await save('private')
  const pin=await p.locator('#panel dd').textContent()
  await click('close')
  assert.equal((await verifyField(receipt)).reports,4)
  assert.deepEqual(await issueCard(receipt),card)
  assert.deepEqual(await compareCards(card,card,pin),{conflict:false,overlap:3})
  assert(!/reports|actions|acks|head|secret|privateKey|timestamp|accountTag/i.test(JSON.stringify(card)))
  await mkdir('.local',{recursive:true})
  await writeFile('.local/browser-card.json',JSON.stringify(card))
  await writeFile('.local/browser-pin.txt',pin)
  await upload(card,pin)
  await wait('review')
  await p.goto(origin+'/moderator.html#field-import')
  await p.locator('#field-file').setInputFiles({name:'Canary-group-receipt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(receipt))})
  await p.locator('#field-form button').click()
  await p.getByText('4 verified reports',{exact:false}).first().waitFor()
  await click('evidence')
  assert.deepEqual(await save('card-export'),card)
  await click('exit')
  // Import only the integration module, without loading the signal application.
  await p.goto(origin+'/room.html')
  const states=await p.evaluate(async([context,card,bad,a,b])=>{
    await import('/assets/canary-signal.js')
    const el=document.createElement('canary-signal')
    document.body.append(el)
    const states=[]
    for(const [page,x] of [[context,card],[bad,card],[bad,a],[bad,b],[bad,a]]){
      await el.check(page,x)
      states.push(el.getAttribute('data-state'))
    }
    return states
  },[contextFor(pin),card,contextFor(pins.conflict),...pair])
  assert.deepEqual(states,['review','unknown','review','conflict','conflict'])
  assert.deepEqual(errors,[])
  console.log('Fresh 4/5 private receipt, 3-proof public subset, moderator import and independent component passed. No external or API requests.')
}catch(e){
  console.error(errors.slice(0,4),(await p.locator('body').innerText()).slice(-1200))
  await p.screenshot({path:'.local/signal-fail.png',fullPage:true})
  throw e
}finally{await browser.close();await globalThis.curve_bn128?.terminate()}
