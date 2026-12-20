// SPDX-License-Identifier: GPL-3.0-only
// File-only browser integration test. A bench session cannot be relabelled
// as a witnessed trial. No user profile, wallet or network is available.
import assert from 'node:assert/strict'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { sessionId,verifyField } from '../src/field.js'
const base='.local/field/bench01'
const work='.local/field-test/'
const json=async name=>JSON.parse(await readFile(name,'utf8'))
const useHost=existsSync(base+'/HOST-PRIVATE.json')&&!process.argv.includes('--review')
const invite=await json(useHost?base+'/invite.json':'docs/example/field-invite.json')
assert.equal(invite.mode,'bench')
const current=useHost?await json(base+'/HOST-PRIVATE.json'):null
if(current)assert.equal(current.session,sessionId(invite))
await mkdir(work,{recursive:true})
execFileSync(process.execPath,['scripts/field-build.js','--test'],{stdio:'inherit'})
const url=pathToFileURL(resolve(work+'Canary.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(width=1280){
  const context=await browser.newContext({viewport:{width,height:960},offline:true})
  await context.route('**/*',route=>{
    const target=route.request().url()
    if(target===url||/^(blob|data):/.test(target))return route.continue()
    errors.push('unexpected external request')
    return route.abort()
  })
  const p=await context.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await p.goto(url)
  await p.locator('#invite').waitFor({state:'attached',timeout:7000})
  await load(p,'invite',[invite],'#guest')
  return p
}
async function load(p,id,items,expect){
  await p.locator('#'+id).setInputFiles(items.map((x,i)=>({name:'file-'+i+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))})))
  await p.locator(expect).waitFor({state:'attached'})
}
async function save(p){
  const d=p.waitForEvent('download')
  await p.click('#out')
  const file=await d
  const result=JSON.parse(await readFile(await file.path(),'utf8'))
  assert(!/private|seed|pkcs8|personal|inviteCode|accountTag/i.test(JSON.stringify(result)))
  return result
}
async function shot(p,name){
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.screenshot({path:'docs/screens/field-'+name+'.png',fullPage:true})
}
async function publicReview(){
  const reader=await open(390)
  const receipt=await json('docs/example/field-bench.json')
  assert.deepEqual(receipt.log.roster.offer,invite)
  await reader.click('#audit')
  const changed=structuredClone(receipt)
  changed.acks.pop()
  await load(reader,'final',[changed],'.error')
  assert.equal(await reader.locator('.count').count(),0)
  await load(reader,'final',[receipt],'.count')
  assert.deepEqual(await save(reader),receipt)
  assert(await reader.evaluate(()=>document.body.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  execFileSync(process.execPath,['scripts/field-verify.js'],{stdio:'inherit'})
  console.log('Offline public receipt verification passed. Missing confirmation rejected. No operator mailbox used.')
}
async function wholeRehearsal(){
  const host=await open()
  await shot(host,'start')
  await host.click('#host')
  await load(host,'host',[{...current,session:'wrong'}],'.error')
  await load(host,'host',[current],'#joins')
  const people=[],joins=[],sealed=[],acks=[]
  for(let i=0;i<5;i++){
    const p=await open(i===0?390:1190)
    people.push(p)
    await p.click('#guest')
    assert(await p.locator('#enroll').isDisabled())
    await p.check('#consent')
    await p.click('#enroll')
    await p.waitForSelector('#out')
    if(!i)await shot(p,'checkin')
    joins.push(await save(p))
    console.log('Independent test context',i+1,'of 5')
  }
  await load(host,'joins',[joins[0],...joins.slice(0,4)],'.error')
  await load(host,'joins',joins,'#lock')
  assert(await host.locator('#lock').isDisabled())
  for(let i=0;i<5;i++)await host.check('#code'+i)
  await host.click('#lock')
  await host.waitForSelector('#out')
  const roster=await save(host)
  for(const [i,p] of people.entries()){
    await load(p,'roster',[roster],'#yes')
    assert(await p.locator('#yes').isDisabled())
    if(!i)await shot(p,'choice')
    assert(await p.locator('#card').isHidden())
    await p.check('#agree')
    assert(await p.locator('#card').isVisible())
    await p.click(i<3?'#yes':'#no')
    await p.waitForSelector('#out')
    sealed.push(await save(p))
  }
  console.log('Five equal-size encrypted replies')
  assert.equal(new Set(sealed.map(x=>JSON.stringify(x).length)).size,1)
  const relay=await open()
  await relay.click('#relay')
  await load(relay,'mail',[sealed[0],...sealed.slice(0,4)],'.error')
  await load(relay,'mail',sealed,'#out')
  const batch=await save(relay)
  const damaged=structuredClone(batch)
  const s=damaged.bodies[0]
  damaged.bodies[0]=s.slice(0,900)+(s[900]==='A'?'B':'A')+s.slice(901)
  await load(host,'mix',[damaged],'.error')
  assert.equal(await host.locator('#acks').count(),0)
  await load(host,'mix',[batch],'#acks')
  const log=await save(host)
  const wrong=structuredClone(log)
  wrong.actions[0].choice=wrong.actions[0].choice==='pass'?'report':'pass'
  await load(people[0],'log',[wrong],'.error')
  for(const p of people){
    await load(p,'log',[log],'#final')
    acks.push(await save(p))
  }
  await load(host,'acks',[acks[0],...acks.slice(0,4)],'.error')
  await load(host,'acks',acks,'.count')
  const result=await save(host)
  const summary=await verifyField(result)
  assert.equal(summary.mode,'bench')
  assert.equal(summary.reports,3)
  assert.equal(summary.passes,2)
  assert.equal(summary.confirmations,5)
  assert(summary.review)
  await shot(host,'result')
  for(const p of people)await load(p,'final',[result],'.count')
  const reader=await open()
  await reader.click('#audit')
  await load(reader,'final',[result],'.count')
  assert.deepEqual(await save(reader),result)
  assert.deepEqual(errors,[])
  await writeFile(work+'field-bench.json',JSON.stringify(result,null,2)+'\n')
  execFileSync(process.execPath,['scripts/field-verify.js',work+'field-bench.json'],{stdio:'inherit'})
  console.log('All file-only checks passed. No requests off-device. No humans enrolled.')
}
try{
  if(useHost)await wholeRehearsal()
  else await publicReview()
}catch(e){
  console.error(errors.slice(0,4))
  for(const ctx of browser.contexts()){
    const p=ctx.pages()[0]
    if(p)console.error((await p.evaluate(()=>document.querySelector('#status')?.innerText||document.body.innerText.slice(0,60))).slice(0,150))
  }
  throw e
}finally{await browser.close();await globalThis.curve_bn128?.terminate()}
