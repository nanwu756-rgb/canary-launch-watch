import { chromium } from 'playwright-core'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const name='ui-'+randomUUID()
const dir='.local/watch/'+name
await mkdir('docs/screens',{recursive:true})
execFileSync(process.execPath,['scripts/watch.js','prepare',name])
const origin='http://127.0.0.1:43181'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],clients=[]
const click=(p,id)=>p.locator('[data-key="'+id+'"]').click()
const visible=(p,text)=>p.getByText(text,{exact:false}).first().waitFor()
const upload=(p,selector,...values)=>p.locator(selector).setInputFiles(values.map((data,i)=>({
  name:i+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
})))
async function open(width){
  const ctx=await browser.newContext({viewport:{width,height:980}})
  const p=await ctx.newPage()
  p.setDefaultTimeout(16000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100))})
  await ctx.route('**/*',r=>{
    const req=r.request()
    if(!req.url().startsWith('blob:') && (!req.url().startsWith(origin+'/')||req.method()!=='GET'||req.url().includes('/api/'))){
      errors.push('Unexpected request');return r.abort()
    }
    return r.continue()
  })
  await p.goto(origin+'/pilot.html')
  clients.push(p)
  await visible(p,'3 verified')
  await p.evaluate(()=>document.fonts.ready)
  return p
}
async function download(p,id){
  const waiting=p.waitForEvent('download')
  await click(p,id)
  const parts=[]
  for await(const part of await (await waiting).createReadStream())parts.push(part)
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
async function capture(p,name){
  await p.locator('#toast').waitFor({state:'hidden',timeout:600}).catch(()=>p.waitForTimeout(250))
  await p.screenshot({path:'docs/screens/'+name+'.png',fullPage:true})
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
}
try{
  const host=await open(1366)
  await capture(host,'pilot')
  await click(host,'evidence')
  await visible(host,'7,278,228 gas')
  await capture(host,'pilot-probe')
  await click(host,'close')
  await click(host,'tamper')
  await visible(host,'False balance rejected')
  await click(host,'check')
  await visible(host,'5 enrollment proofs and 3 reports verified')
  const initial=JSON.parse(await readFile(dir+'/rehearsal.json'))
  const people=[]
  for(let i=0;i<5;i++){
    const p=await open([390,360,768,1024,1280][i])
    if(!i)await capture(p,'pilot-mobile')
    people.push(p)
  }
  for(const p of clients){
    await upload(p,'#pilot-file',initial)
    await visible(p,'0 verified')
  }
  const reports=[]
  for(const [i,p] of people.entries()){
    if(!i){
      const other={round:initial.batch.round,seed:'0x'+'aa'.repeat(32)}
      await upload(p,'#seat-file',other)
      await visible(p,'Rejected.')
    }
    await p.locator('#seat-file').setInputFiles(dir+'/seat-'+(i+1)+'-PRIVATE.json')
    await visible(p,'Seat recognized')
    if(i>=3)continue
    await click(p,'send')
    const report=await download(p,'prove')
    assert.deepEqual(Object.keys(report).sort(),['host','proof'])
    reports.push(report)
  }
  await upload(host,'#report-files',...reports,reports[0],{...reports[1],host:'fin-rewards.example'})
  await visible(host,'3 accepted · 1 repeated · 1 invalid')
  const final=await download(host,'export')
  for(const [i,p] of people.entries()){
    await upload(p,'#pilot-file',final)
    await visible(p,'3 verified')
    if(i<3)await visible(p,'1 of 1 saved reports included')
  }
  const receipt=await download(people[0],'receipt')
  await upload(people[0],'#pilot-file',initial)
  await visible(people[0],'History conflict')
  for(const [index,client] of [host,people[0]].entries()){
    await client.goto(origin+'/pilot.html#bsc')
    await visible(client,'One operator controls all five')
    await client.evaluate(()=>document.fonts.ready)
    await client.locator('#toast').waitFor({state:'hidden'})
    await capture(client,index?'bsc-mobile':'bsc')
    await click(client,'replay')
    await visible(client,'3 accepted · 1 duplicate blocked · 1 edited domain blocked')
    await click(client,'tamper')
    await visible(client,'False balance rejected')
    await click(client,'check')
    await visible(client,'5 balances · 5 controller commitments · 5 enrollment proofs · 3 reports')
    assert.deepEqual(await download(client,'export'),JSON.parse(await readFile('docs/example/bsc-pilot.json')))
    assert.deepEqual(await download(client,'receipt'),JSON.parse(await readFile('docs/example/bsc-receipt.json')))
    await click(client,'evidence')
    await visible(client,'7 accounts · 24 storage slots')
    assert.deepEqual(await download(client,'storage'),JSON.parse(await readFile('docs/example/bsc-storage.json')))
    await click(client,'close')
    await client.getByRole('link',{name:'Review case'}).click()
    await visible(client,'Five WATCH balances and controllers checked')
    await visible(client,'3 verified reports')
    assert(await client.evaluate(()=>document.body.scrollWidth<=innerWidth))
  }
  console.log('BSC state proof, replay, tamper, exports and moderator handoff verified on desktop and mobile.')
  assert.deepEqual(errors,[])
  await writeFile(dir+'/final.json',JSON.stringify(final))
  await writeFile(dir+'/checkpoint.json',JSON.stringify(receipt))
  const audited=JSON.parse(execFileSync(process.execPath,['scripts/watch.js','audit',dir+'/final.json',dir+'/checkpoint.json'],{encoding:'utf8'}))
  assert.equal(audited.verified,3)
  assert.equal(audited.credentialProofs,5)
  console.log('WATCH browser pass. Five distinct enrolled seats, three valid, one duplicate, one tamper, wrong seat and rollback blocked. SDK and Solidity OK. No API or external requests.')
} catch(err){
  console.log(errors)
  for(const p of clients)console.log((await p.locator('#status').textContent({timeout:200}).catch(()=>''))||'No status')
  throw err
}finally{await browser.close()}
