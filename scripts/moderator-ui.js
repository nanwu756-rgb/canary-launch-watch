import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
import {head} from '../src/room-policy.js'

const origin='http://127.0.0.1:43181'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],outbound=[]
const p=await browser.newPage({viewport:{width:1366,height:925}})
p.setDefaultTimeout(15000)
const visible=msg=>p.getByText(msg,{exact:false}).first().waitFor()
const click=id=>p.locator('#'+id).click()
const capture=async name=>{
  await p.screenshot({path:'docs/screens/'+name+'.png',fullPage:true})
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
}
async function save(id){
  const pending=p.waitForEvent('download')
  await click(id)
  const parts=[]
  for await(const b of await (await pending).createReadStream())parts.push(b)
  return Buffer.concat(parts).toString('utf8')
}
async function upload(log,receipt){
  await click('import')
  for(const [field,value] of [['log',log],['anchor',receipt]])
    await p.locator('#'+field).setInputFiles({name:field+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))})
  await p.locator('#files button').click()
}
async function uploadField(value){
  await click('field')
  await p.locator('#field-file').setInputFiles({
    name:'Canary-receipt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))
  })
  await p.locator('#field-form button').click()
}
const example=async name=>JSON.parse(await readFile('docs/example/'+name+'.json'))
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
await p.context().route('**/*',r=>{
  const q=r.request()
  if(!q.url().startsWith('blob:')&&(!q.url().startsWith(origin+'/')||q.method()!=='GET'||q.url().includes('/api/'))){
    outbound.push(q.method());return r.abort()
  }
  return r.continue()
})
try{
  await p.goto(origin+'/moderator.html')
  await visible('3 verified reports')
  await p.evaluate(()=>document.fonts.ready)
  await capture('inbox')
  await p.locator('[data-host="1"]').click()
  await visible('more distinct reports needed')
  assert.equal(await p.locator('#save').count(),0)
  await p.locator('[data-host="0"]').click()
  await p.selectOption('#decision','caution')
  assert(await p.locator('#save').isDisabled())
  await p.locator('#exercise summary').click()
  await visible('no claim campaign is running')
  await click('channels')
  assert(await p.locator('#save').isDisabled())
  await click('team')
  await click('save')
  await visible('Community caution')
  const english=await save('download')
  assert(english.includes('[Exercise draft'))
  await click('zh')
  const chinese=await save('download')
  assert(chinese.includes('演练草稿'))
  for(const text of [english,chinese]){
    assert(text.includes('claim-moonfin[.]example'))
    assert(!/0x|[0-9]|nullifier|https?:|claim-moonfin\.example/.test(text))
  }
  await capture('moderator-caution')
  await click('exit')
  const note=JSON.parse(await save('case-file'))
  assert.equal(note.action,'caution')
  assert.deepEqual(note.anchor,await example('five-receipt'))
  await p.reload()
  await visible('Draft ready')
  const initial=await example('five-seats')
  initial.records.pop()
  initial.head=head(initial.pin,initial.records)
  await upload(initial,{pin:initial.pin,size:2,head:initial.head})
  await visible('Evidence rejected')
  await visible('Draft ready')
  await upload(await example('room'),await example('first-receipt'))
  await visible('Imported ROOM')
  await visible('Full participation')
  await upload({board:await example('watch-board'),batch:await example('watch-batch')},await example('watch-receipt'))
  await visible('Imported WATCH')
  await click('save')
  await visible('Investigating')
  await p.setViewportSize({width:390,height:844})
  await capture('inbox-mobile')
  await click('reset')
  await click('clear')
  await visible('Review due')
  for(const w of [320,360,768,950,1280]){
    await p.setViewportSize({width:w,height:922})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'overflow at '+w)
  }
  await p.setViewportSize({width:390,height:844})
  await p.goto('about:blank')
  await p.goto(origin+'/moderator.html#field')
  await visible('Field sample')
  await visible('5 fresh credentials · 5 confirmations · 20 proofs verified')
  await visible('One-machine rehearsal.')
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await capture('field-inbox-mobile')
  await p.setViewportSize({width:1280,height:910})
  await capture('field-inbox')
  await p.setViewportSize({width:390,height:844})
  const field=await example('field-bench')
  await uploadField(field)
  await visible('Imported Field receipt')
  await p.selectOption('#decision','caution')
  assert(await p.locator('#save').isDisabled())
  await click('channels')
  assert(await p.locator('#save').isDisabled())
  await click('team')
  await click('save')
  await visible('Community caution')
  await click('exit')
  const review=JSON.parse(await save('case-file'))
  assert.equal(review.action,'caution')
  assert.equal(review.anchor.format,'canary/field-anchor/1')
  assert.deepEqual(review.anchor,JSON.parse(await save('receipt')))
  assert(!/nullifier|points|member|scope/i.test(JSON.stringify(review)))
  const invalid=structuredClone(field)
  invalid.acks.pop()
  for(const data of [invalid,{padding:' '.repeat(65536)}]){
    await uploadField(data)
    await visible('Evidence rejected')
    await visible('Draft ready')
  }
  await p.evaluate(anchor=>{
    sessionStorage.setItem('canary.moderator.v1.'+anchor.pin+'.anchor',JSON.stringify({...anchor,head:anchor.pin}))
  },review.anchor)
  await uploadField(field)
  await visible('Evidence rejected')
  await visible('The previous verified snapshot is still shown.')
  assert.deepEqual(errors,[])
  assert.deepEqual(outbound,[])
  console.log('Room, WATCH and Field evidence, rollback, action gates, bilingual drafts and mobile layouts passed. No API calls or external requests.')
}catch(e){console.log(errors,(await p.locator('body').innerText({timeout:2000})).slice(0,900));throw e}
finally{await browser.close()}
