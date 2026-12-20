// SPDX-License-Identifier: GPL-3.0-only
// Local social preview rendered from the project's SVGs and bundled fonts.
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
const raw=(path,kind)=>'data:'+kind+';base64,'+readFileSync(path).toString('base64')
const logo=raw('public/canary.svg','image/svg+xml')
const art=raw('public/lookout.svg','image/svg+xml')
const type=raw('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2','font/woff2')
const body=raw('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','font/woff2')
const b=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await b.newPage({viewport:{width:1200,height:630}})
  await p.setContent(`<!doctype html><meta charset="utf-8">
  <style>
    @font-face{font-family:Title;src:url(${type});font-weight:100 900}
    @font-face{font-family:Body;src:url(${body});font-weight:100 900}
    *{box-sizing:border-box}
    body{margin:0;height:630px;background:#ffdf5d url(${art}) no-repeat right 0 bottom 0 / 58% auto;color:#162c23;font:600 24px Body}
    main{padding:53px 63px}header,div{display:flex;align-items:center}
    header{justify-content:space-between;letter-spacing:1.4px;font-size:19px;font-weight:800}
    div{font:800 46px Title;letter-spacing:-3px;gap:12px}
    img{width:64px}
    h1{font:800 78px/1.03 Title;letter-spacing:-4.9px;margin:61px 0 26px}
    p{font:550 28px/1.3 Body;max-width:520px;letter-spacing:-.65px;margin:0}
    footer{position:absolute;left:63px;bottom:50px;display:flex;gap:9px;align-items:center;font:700 19px Body}
    i{width:22px;height:22px;border-radius:50%;background:#1b3b30}i:nth-child(n+4){background:none;border:2px solid #1b3b30}span{margin-left:9px}
  </style><main><header><div><img src="${logo}" alt="">Canary</div>FOUR.MEME　 /　 BSC TESTNET</header>
  <h1>Should we flag<br>this claim link?</h1>
  <p>Prove a majority without publishing the full vote count.</p>
  <footer><i></i><i></i><i></i><i></i><i></i><span>5 simulated votes · 3 shown</span></footer></main>`)
  await p.evaluate(()=>document.fonts.ready)
  await p.screenshot({path:'docs/screens/cover.png'})
}finally{await b.close()}
