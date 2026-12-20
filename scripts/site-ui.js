// SPDX-License-Identifier: GPL-3.0-only
// Exercise the exact static files under the production headers. No account,
// injected wallet, shared-room service or RPC endpoint in this browser.
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {preview,siteHeaders} from './site-preview.js'
import pins from '../docs/example/signal-pins.json' with {type:'json'}
import sample from '../docs/example/signal-review.json' with {type:'json'}
import pair from '../docs/example/signal-conflict.json' with {type:'json'}

const dest=process.argv.includes('--capture')?'docs/screens':'.local/site-check'
await mkdir(dest,{recursive:true})
assert.equal(await readFile('site/_headers','utf8'),'/*\n'+Object.entries(siteHeaders).map(([k,v])=>'  '+k+': '+v+'\n').join(''))
const server=await preview(0)
const origin='http://127.0.0.1:'+server.address().port
const events=[],errors=[]
let browser
async function checkWidth(p){
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)),p.url()+' layout '+p.viewportSize().width)
}
async function capture(p,name){
  await p.evaluate(()=>document.fonts.ready)
  await checkWidth(p)
  await p.mouse.move(1,1)
  await p.screenshot({path:dest+'/'+name+'.png',fullPage:true})
}
async function save(page,id){
  const download=page.waitForEvent('download')
  await page.click('#'+id)
  return JSON.parse(await readFile(await (await download).path(),'utf8'))
}
function file(data){
  return {name:'test-card.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))}
}
try{
  for(const path of ['/','/signal','/pilot','/moderator','/assets/canary-signal.js','/poster.png','/semaphore-5.wasm','/semaphore-5.zkey','/source.zip','/LICENSE.txt','/THIRD-PARTY.txt','/404.html']){
    const response=await fetch(origin+path)
    assert.equal(response.status,200,path)
    for(const [k,v] of Object.entries(siteHeaders))assert.equal(response.headers.get(k),v)
    const bytes=Buffer.from(await response.arrayBuffer())
    if(path==='/source.zip')assert.deepEqual(bytes,await readFile('Canary-source.zip'))
  }
  for(const path of ['/room.html','/api/rooms','/_headers','/demo/Canary.mp4','/src/signal.js','/missing'])
    assert.equal((await fetch(origin+path)).status,404)
  assert.equal((await fetch(origin+'/',{method:'POST'})).status,403)
  const range=await fetch(origin+'/Canary.mp4',{headers:{Range:'bytes=0-255'}})
  assert.equal(range.status,206)
  assert.equal((await range.arrayBuffer()).byteLength,256)
  browser=await chromium.launch({channel:'chrome',headless:true})
  const ctx=await browser.newContext({viewport:{width:1366,height:935},serviceWorkers:'block'})
  ctx.setDefaultTimeout(18000)
  ctx.on('page',p=>{
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  })
  ctx.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await ctx.route('**/*',route=>{
    const q=route.request(),u=new URL(q.url())
    if(u.protocol==='blob:')return route.continue()
    if(u.origin!==origin||q.method()!=='GET'||u.search||u.pathname.startsWith('/api/')||q.postData()||q.headers()['cookie']){
      errors.push('Unexpected browser request '+q.method()+' '+u.pathname.slice(0,50))
      return route.abort()
    }
    events.push(u.pathname)
    return route.continue()
  })
  const p=await ctx.newPage()
  const click=id=>p.click('#'+id)
  const state=key=>p.waitForSelector('#signal[data-state="'+key+'"]')
  await p.goto(origin)
  await state('review')
  await capture(p,'public-home')
  for(const width of [320,375,390,540,600,768,800,946,1024,1280]){
    await p.setViewportSize({width,height:870})
    await checkWidth(p)
    if(width===390)await capture(p,'public-mobile')
  }
  assert(!events.some(path=>path.endsWith('.mp4')),'Film requested by the launch page')
  await p.click('a.watch-film')
  await p.waitForSelector('video')
  assert.equal(await p.locator('li button').count(),21)
  await capture(p,'public-film')
  await p.setViewportSize({width:320,height:750})
  await checkWidth(p)
  await p.setViewportSize({width:1280,height:870})
  await p.evaluate(()=>{for(const track of document.querySelector('video').textTracks)track.mode='hidden'})
  await p.click('button[data-time="88"]')
  await p.waitForFunction(()=>{
    const v=document.querySelector('video')
    return !v.paused && v.currentTime>=88 && v.readyState>=2 && [...v.textTracks].every(t=>t.cues?.length===21)
  })
  const metadata=await p.evaluate(()=>{
    const v=document.querySelector('video')
    v.pause()
    return [v.duration,v.videoWidth,v.videoHeight,...[...v.textTracks].map(t=>t.language)]
  })
  assert.deepEqual(metadata,[168,1920,1080,'en','zh'])
  await p.click('button[data-time="136"]')
  await p.waitForFunction(()=>document.querySelector('video').currentTime>=136)
  console.log('Pitch page passed · actual playback, chapter seeking, two 21-cue tracks and byte ranges')
  // Match an origin that ignores the Range header, as observed on Pages.
  let fullResponses=0
  const movie=await readFile('site/Canary.mp4')
  await p.route('**/Canary.mp4',async route=>{
    fullResponses++
    await route.fulfill({status:200,contentType:'video/mp4',body:movie})
  })
  await p.reload()
  await p.evaluate(()=>{for(const t of document.querySelector('video').textTracks)t.mode='hidden'})
  for(const at of [88,136,16]){
    await p.click('button[data-time="'+at+'"]')
    await p.waitForFunction(s=>{
      const v=document.querySelector('video')
      return v.currentSrc.startsWith('blob:')&&!v.paused&&!v.seeking&&v.readyState>=2&&
        v.currentTime>s&&v.currentTime<s+3&&[...v.textTracks].every(t=>t.cues?.length===21)
    },at)
  }
  assert.equal(fullResponses,1)
  await p.unroute('**/Canary.mp4')
  console.log('Full-file host passed · one MP4 response, forward and backward chapter playback with captions')
  await p.click('header a:last-child')
  await state('review')
  assert.deepEqual(await save(p,'download'),sample)
  for(const id of ['tamper','swap','repeat']){
    await click(id)
    await p.locator('#finding.good').filter({hasText:'Rejected'}).waitFor()
  }
  console.log('Root, 404, headers, same-origin source, read-only browser and three rejection paths passed')
  await click('compare')
  await click('pair-demo summary')
  const a=await save(p,'left-card'),b=await save(p,'right-card')
  assert.deepEqual([a,b],pair)
  await click('demo-pin')
  assert.equal(await p.inputValue('#pair-pin'),pins.conflict)
  await p.locator('#left-file').setInputFiles(file(a))
  await p.locator('#right-file').setInputFiles(file(sample))
  await click('check-pair')
  await p.waitForSelector('#pair-summary.bad')
  await state('review')
  await p.locator('#right-file').setInputFiles(file(a))
  await click('check-pair')
  await p.locator('#finding.good').filter({hasText:'All 3 decision IDs match'}).waitFor()
  assert.equal(await p.textContent('#status'),'Both verified')
  await click('compare')
  await p.locator('#left-file').setInputFiles(file(a))
  await p.locator('#right-file').setInputFiles(file(b))
  await p.fill('#pair-pin',pins.conflict)
  await click('check-pair')
  await state('conflict')
  await p.waitForSelector('#finding.good')
  assert.equal(await p.isDisabled('#download'),true)
  await capture(p,'public-conflict')
  console.log('Compared files, refused unrelated roster, recognized identical votes and suppressed opposing cards')
  for(const n of [4,0,5,2]){
    await click('start')
    await p.selectOption('#count',String(n))
    const before=performance.now()
    await click('generate')
    await p.waitForSelector('#reveal:not([hidden])',{timeout:90000})
    await state(n>=3?'review':'hold')
    assert.equal(await p.locator('#full-dots i.report').count(),n)
    assert.equal(await p.locator('#card-dots i.sealed').count(),2)
    if(n===4){
      await capture(p,'public-round')
      await p.setViewportSize({width:320,height:800});await checkWidth(p)
      await p.setViewportSize({width:390,height:865});await capture(p,'public-round-mobile')
      await p.setViewportSize({width:1280,height:870})
      await p.evaluate(()=>{window.originalOpen=window.open;window.open=()=>null})
      await click('handoff')
      await p.getByText('New tab blocked.',{exact:false}).waitFor()
      await p.evaluate(()=>{window.open=window.originalOpen;delete window.originalOpen})
    }
    const card=await save(p,'download')
    const popup=p.waitForEvent('popup')
    await click(n===2?'inbox':'handoff')
    const tab=await popup
    await tab.waitForSelector('#app .success',{timeout:45000})
    assert.equal(new URL(tab.url()).hash,'#round')
    assert.equal(await tab.evaluate(()=>opener===null),true)
    assert.match(await tab.innerText('#app'),new RegExp(n+' verified reports'))
    assert(!await tab.evaluate(()=>/[\x22](actions|proofs|acks|log|roster|secret)[\x22]/.test(Object.values(sessionStorage).join(''))||localStorage.length!==0))
    if([0,5].includes(n))assert.match(await tab.innerText('.card .alert'),/every/)
    if(n<3){
      assert.match(await tab.innerText('#app'),/All five replies are final/)
      assert.equal(await tab.locator('#save').count(),0)
    }
    if(n===4){
      await capture(tab,'public-moderator')
      await tab.selectOption('#decision','caution')
      assert(await tab.isDisabled('#save'))
      await tab.check('#channels');await tab.check('#team');await tab.click('#save')
      await tab.waitForSelector('#copy')
      assert.doesNotMatch(await tab.textContent('#copy'),/0x|\d|https?:/)
      await tab.click('#exit')
    }
    await tab.click('#evidence')
    assert.deepEqual(await save(tab,'card-export'),card)
    if(n===4){
      await tab.reload()
      await tab.getByText('This tab needs a fresh handoff.',{exact:false}).waitFor()
    }
    await tab.close()
    console.log('Simulated reports',n,'of five · public subset and moderator match · exercise ms',Math.round(performance.now()-before))
  }
  await p.goto(origin+'/pilot.html#bsc')
  await p.locator('#count').filter({hasText:'3 verified'}).waitFor()
  assert.equal(await p.locator('input[type=file],[data-key="load"]').count(),0)
  await p.click('[data-key="evidence"]')
  await p.getByText('5 balances and 5 controllers verified',{exact:false}).first().waitFor()
  await p.click('[data-key="close"]')
  await p.goto(origin+'/moderator.html#field')
  await p.locator('#app .success').waitFor()
  await p.goto(origin+'/moderator.html#room/test')
  await p.getByText('Evidence rejected.',{exact:false}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Verified WATCH, moderator, opener isolation and no shared service. Chrome '+browser.version()+' · '+events.length+' same-origin GETs, zero third-party requests.')
}catch(err){
  console.error(errors.slice(0,6))
  for(const page of browser?.contexts()[0]?.pages()??[])console.error(page.url(),(await page.innerText('body').catch(()=>'' )).slice(-450))
  throw err
}finally{await browser?.close();server.close()}
