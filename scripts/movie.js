import { spawn, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { scenes } from './scenes.js'
import { score } from './score.js'
import { preview } from './site-preview.js'
import assert from 'node:assert/strict'

const duration=8, fps=15, size=scenes.length*duration
for(const dir of ['demo','.local']) mkdirSync(dir,{recursive:true})
const server=await preview(0)
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(url=origin){
  const context=await browser.newContext({viewport:{width:1312,height:942}})
  const p=await context.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror',err=>errors.push(err.message))
  await context.route('**/*',route=>{
    const u=route.request().url()
    if((u.startsWith(origin+'/')&&!u.includes('/api/')&&route.request().method()==='GET')||u.startsWith('blob:'))return route.continue()
    errors.push('Unexpected external request')
    return route.abort()
  })
  await p.goto(url)
  await p.evaluate(()=>document.fonts.ready)
  return p
}
const base64 = path => readFileSync(path).toString('base64')
const time = sec => new Date(1000*sec).toISOString().slice(11,19)
const shots=[]
const visible=(p,txt)=>p.getByText(txt,{exact:false}).first().waitFor()
let result,inbox,pilot,pin
async function getImage(p, focus){
  await p.mouse.move(2,2)
  const el=focus?p.locator(focus).first():null
  if(el)await el.scrollIntoViewIfNeeded()
  await p.waitForTimeout(240)
  const box=el?await el.boundingBox():null
  return {box,image:(await p.screenshot()).toString('base64')}
}
async function save(p,id,file){
  const dl=p.waitForEvent('download')
  await p.click('#'+id)
  await (await dl).saveAs(file)
}
try {
  const host=await open(origin+'/signal.html')
  const cardFile='.local/movie-card.json'

  const state=type=>host.waitForSelector('#signal[data-state="'+type+'"]')
  await state('review')
  for(const [i,[title,body,zh,focus]] of scenes.entries()) {
    let p=host,before
    async function transition(a,key) {
      before=await getImage(a,key)
      await a.click(key)
    }
    if(i===2)await transition(host,'#launch')
    if(i===3){await transition(host,'#proof-test');await visible(host,'Rejected. One bit')}
    if(i===4){
      await host.click('#close')
      pilot=await open(origin+'/pilot.html#bsc')
      await visible(pilot,'3 verified')
      await pilot.locator('#toast').waitFor({state:'hidden'})
      p=pilot
    }
    if(i===5){
      await transition(pilot,'[data-key="evidence"]')
      await visible(pilot,'5 balances and 5 controllers verified')
      p=pilot
    }
    if(i===6){
      await transition(host,'#start')
      await host.selectOption('#count','4')
    }
    if(i===7){
      await host.click('#generate')
      before=await getImage(host,'#progress')
      await host.waitForSelector('#source:text("New simulation")',{timeout:60000})
      await state('review')
      await host.click('#data')
      await visible(host,'4 of 5 reported')

    }
    if(i===8){
      await host.click('#close')
      await save(host,'download',cardFile)
    }
    if(i===9){
      await transition(host,'#roster')
      pin=await host.locator('#full-pin').textContent()
    }
    if(i===10){
      await host.click('#close')
      const out=JSON.parse(execFileSync(process.execPath,['scripts/verify-signal.js',cardFile,pin],{encoding:'utf8'}))
      if(out.verified[0].outcome!=='review'||out.verified[0].pin!==pin)throw Error('Unexpected proof card')
      const {domain,block,outcome}=out.verified[0]
      result={exercise:out.exercise,engines:out.engines,perCard:out.perCard,verified:[{block,domain,outcome}]}
    }
    if(i===11){
      const popup=host.waitForEvent('popup')
      await transition(host,'#handoff')
      inbox=await popup
      inbox.on('pageerror',err=>errors.push(err.message))
      await visible(inbox,'4 verified reports')
      await inbox.click('#evidence')
      const exported=inbox.waitForEvent('download')
      await inbox.click('#card-export')
      const path=await (await exported).path()
      assert.deepEqual(JSON.parse(readFileSync(path)),JSON.parse(readFileSync(cardFile)))
      await inbox.click('#exit')
      p=inbox
    }
    if(i===12){
      await transition(inbox,'#exercise summary')
      await visible(inbox,'no claim campaign is running')
      p=inbox
    }
    if(i===13){
      await inbox.locator('#decision').selectOption('caution')
      await inbox.locator('#channels').check()
      await inbox.locator('#team').check()
      await transition(inbox,'#save')
      await visible(inbox,'Community caution')
      p=inbox
    }
    if(i===14||i===15){
      await transition(host,i===14?'#swap':'#repeat')
      await host.waitForSelector('#finding.good')
    }
    if(i===16){await transition(host,'#hold');await state('hold')}
    if(i===17){
      await host.click('#compare')
      await host.click('#pair-demo summary')
      for(const side of ['left','right']){
        const download=host.waitForEvent('download')
        await host.click('#'+side+'-card')
        const dl=await download
        await host.locator('#'+side+'-file').setInputFiles({name:dl.suggestedFilename(),mimeType:'application/json',buffer:readFileSync(await dl.path())})
      }
      await host.click('#demo-pin')
      await transition(host,'#check-pair')
      await state('conflict')
      await host.waitForSelector('#finding.good')
    }
    if(i===18)await transition(host,'#privacy')
    if(i===19){
      await host.click('#close');await host.click('#review')
      await state('review')
      await transition(host,'#integration')
    }
    if(i===20){await host.click('#close');await host.evaluate(()=>scrollTo(0,0))}
    const shot=await getImage(p,focus)
    shots.push({title,body,before,...shot,cli:i===10?result:null})
    console.log(title)
  }
  if(errors.length) throw Error(errors[0])
  const stage = await browser.newPage()
  await stage.evaluate(async ({shots,font1,font2,logo,seconds})=>{
    for (const [name,data] of [['Title',font1],['Body',font2]]) {
      const face = new FontFace(name,'url(data:font/woff2;base64,'+data+')',{weight:'100 900'})
      document.fonts.add(await face.load())
    }
    const image = async src => {const i=new Image(); i.src=src; await i.decode(); return i}
    for(const s of shots) {
      s.img=await image('data:image/png;base64,'+s.image)
      if(s.before) s.before.img=await image('data:image/png;base64,'+s.before.image)
    }
    const bird = await image('data:image/svg+xml;base64,'+logo)
    const canvas=document.createElement('canvas')
    canvas.width=1920; canvas.height=1080
    const c=canvas.getContext('2d')
    const yellow='#ffdf5d', white='#f9fbf3'
    function rect(x,y,w,h,r,color) {
      c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
    }
    function text(s,x,y,font,color=white) {
      c.fillStyle=color;c.font=font;c.fillText(s,x,y)
    }
    function wrap(s,x,y,width,line,font,color) {
      c.font=font
      let buf=''
      for (const word of s.split(' ')){
        if(buf && c.measureText(buf+' '+word).width>width) {text(buf,x,y,font,color);y+=line;buf=''}
        buf+=(buf?' ':'')+word
      }
      text(buf,x,y,font,color)
      return y
    }
    const ease=u=>1-(1-Math.min(1,Math.max(0,u)))**3
    window.draw=(i,u)=>{
      const s=shots[i], phase=u/seconds
      rect(0,0,1920,1080,0,'#142c23')
      c.drawImage(bird,54,53,76,76)
      text('Canary',141,109,'800 47px Title')
      text('FOUR.MEME    /    BNB CHAIN',62,178,'700 22px Body','#b6c8b9')
      c.save()
      c.globalAlpha=.45+.55*ease(u*2.5)
      c.translate(0,20*(1-ease(u*2.5)))
      text('0'.concat(i+1).slice(-2)+'   /   '+shots.length,62,339,'700 24px Body',yellow)
      const end=wrap(s.title,60,424,422,62,'800 53px Title',white)
      wrap(s.body,62,end+75,424,46,'450 32px Body','#d8e6d8')
      c.restore()
      text(i===4||i===5?'BSC TESTNET    •    ONE OPERATOR':'BSC TESTNET    •    SIMULATED VOTES',62,1008,'700 20px Body',yellow)
      rect(0,1068,1920,12,0,'#405649')
      rect(0,1068,1920*(i+phase)/shots.length,12,0,yellow)
      c.save()
      c.beginPath();c.roundRect(546,69,1312,942,28);c.clip()
      if(s.cli) {
        rect(546,69,1312,942,0,'#0e1d18')
        text('Local verification     /     actual CLI output',620,173,'700 36px Body',yellow)
        text('npm run verify:signal -- CARD.json ROSTER_PIN',620,244,'26px monospace','#b9cdbc')
        const lines=JSON.stringify(s.cli,null,2).split('\n')
        for(let k=0;k<lines.length && k<3+u*14;k++)
          text(lines[k],620,300+k*32,'23px monospace',lines[k].includes('verified')?yellow:white)
      } else {
        const shot=s.before && u<1.4?s.before:s
        if(s.before && u>=1.4) u-=1.4
        const r=shot.box
        const z=r&&r.width<750?1+.055*ease((u-.1)/2):1
        c.translate(546-Math.max(0,Math.min(1312,r?r.x+r.width/2:650))*(z-1),69-(r?r.y+r.height/2:450)*(z-1))
        c.scale(z,z)
        c.drawImage(shot.img,0,0)
        if(r && r.width<1150) {
          c.beginPath();c.roundRect(r.x-7,r.y-7,r.width+14,r.height+14,17)
          c.strokeStyle='#e79417'; c.lineWidth=4;c.globalAlpha=ease(u*2)*(.79+.19*Math.sin(u*3));c.stroke()
          const at=Math.min(1250,r.x+r.width-15), y0=r.y+r.height-5
          c.translate(at+42*(1-ease(u)),y0+37*(1-ease(u)))
          c.globalAlpha=ease(u*3)
          c.beginPath();c.moveTo(0,0);c.lineTo(9,32);c.lineTo(15,23);c.lineTo(24,35);c.lineTo(30,30);c.lineTo(21,19);c.lineTo(33,15);c.closePath()
          c.fillStyle='#173729';c.strokeStyle='white';c.lineWidth=3;c.stroke();c.fill()
        }
      }
      c.restore()
      return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    }
  },{shots,seconds:duration,logo:base64('public/canary.svg'),
     font1:base64('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'),
     font2:base64('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')})
  score(size)
  for (const [lang,j] of [['en',1],['zh',2]]) writeFileSync('demo/Canary.'+lang+'.srt',scenes.map((s,i)=>`${i+1}\n${time(i*duration)},000 --> ${time((i+1)*duration)},000\n${s[j]}\n`).join('\n'))
  writeFileSync('docs/DEMO.md','# Canary · 2:48 demo script\n\nThe English text appears beside the captured local app. The optional subtitle files contain English and simplified Chinese. The cut uses selected browser states, guided zooms and holds. Durations are editorial. The CLI card shows selected fields from actual JSON output. The instrumental cue is synthesized locally. There is no spoken narration.\n\n| Time | Browser action | On-screen copy |\n|---|---|---|\n'+scenes.map(([title,body,zh,f,a],i)=>`| ${time(i*duration).slice(3)} | ${a} | **${title}** ${body} |`).join('\n')+'\n\nAfter building the static site, run npm run movie with Chrome and FFmpeg with libx264. The recorder starts its own loopback server. The script overwrites the local cut, script, subtitles and local proof samples in .local/. The full test receipt passes between browser tabs in memory. The saved public card is checked against the moderator export. The film deliberately reveals this simulation’s vote count. Fresh runs use new credentials.\n')
  const ff = spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-f','f32le','-ar','44100','-ac','1','-i','.local/canary.f32','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-af','volume=4dB','-c:a','aac','-b:a','128k','-movflags','+faststart','demo/Canary.mp4'],{stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close')
  for (let i=0;i<shots.length;i++) {
    for (let frame=0;frame<duration*fps;frame++) {
      const bytes = Buffer.from(await stage.evaluate(([i,t])=>window.draw(i,t),[i,frame/fps]),'base64')
      if(frame===46) writeFileSync('.local/frame-'+i+'.jpg',bytes)
      if(!ff.stdin.write(bytes)) await once(ff.stdin,'drain')
    }
    console.log('Rendered',i+1)
  }
  ff.stdin.end()
  if((await done)[0]!==0) throw Error('Video encode failed')
} finally { await browser.close();server.close() }
