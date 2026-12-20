// SPDX-License-Identifier: GPL-3.0-only
// A separate Vite graph for static hosting. No local Room pages, credentials,
// env files, SQLite service or deploy tools in the web root.
import {build} from 'vite'
import {copyFile,writeFile,readFile,lstat} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import config from '../vite.config.js'
import {loadArtifacts} from '../src/artifacts.js'
import {film} from './film.js'
import {siteHeaders} from './site-preview.js'

const out='site'
const hasFilm=await lstat('demo/Canary.mp4').then(m=>m.isFile()).catch(e=>{if(e.code!=='ENOENT')throw e;return false})
const html=['signal.html','moderator.html','pilot.html']
await loadArtifacts(name=>readFile('public/'+name))
const prior=await lstat(out).catch(e=>{if(e.code!=='ENOENT')throw e})
if(prior)assert(prior.isDirectory()&&!prior.isSymbolicLink(),'Invalid site output')
await build({
  ...config,configFile:false,envFile:false,mode:'showcase',base:'/',logLevel:'warn',
  plugins:[{
    name:'canary-static',
    transformIndexHtml:{order:'pre',handler(doc){
      return doc.replace('<!-- pitch -->',hasFilm?'<a class="watch-film" href="/film.html">Watch the pitch · 2:48</a>':'')
        .replaceAll('href="/room.html" class="brand"','href="/signal.html" class="brand"')
        .replace('<a href="/room.html">Shared watch</a>','<a href="/signal.html">Launch signal</a>')
        .replace('<a href="/room.html">Shared room ↗</a>','<a href="/source.zip" download>Source · GPLv3 ↓</a>')
        .replace('<a href="/index.html" target="_blank" rel="noopener">Solo demo ↗</a>','<a href="/source.zip" download>Download source ↓</a>')
        .replace('href="/pilot.html" aria-current','href="/pilot.html#bsc" aria-current')
        .replace('href="/moderator.html" aria-current','href="/moderator.html#field" aria-current')
        .replaceAll('Holder pilot','WATCH pilot')
        .replace('</head>',`  <meta property="og:title" content="Canary · Should we flag this link?">
  <meta property="og:description" content="One claim link. Five simulated replies. A public proof of a majority on a real BSC testnet launch.">
  <meta property="og:type" content="website">
  <meta property="og:image" content="/poster.png">
  <meta name="twitter:card" content="summary_large_image">
</head>`)
    }}
  }],
  build:{...config.build,copyPublicDir:false,outDir:out,emptyOutDir:true,
    rollupOptions:{...config.build.rollupOptions,input:[...html,'src/signal-element.js']}}
})
for(const page of html){
  const body=await readFile(out+'/'+page,'utf8')
  assert(!/(?:room\.html|127\.0\.0\.1|localhost|href="\/index\.html")/.test(body),'Local navigation in '+page)
}
for(const file of ['THIRD-PARTY.txt','canary.svg','lookout.svg','semaphore-5.wasm','semaphore-5.zkey'])
  await copyFile('public/'+file,out+'/'+file)
await copyFile('LICENSE',out+'/LICENSE.txt')
await copyFile('Canary-source.zip',out+'/source.zip')
await copyFile(out+'/signal.html',out+'/index.html')
await copyFile('docs/screens/cover.png',out+'/poster.png')
await writeFile(out+'/_headers','/*\n'+Object.entries(siteHeaders).map(([k,v])=>'  '+k+': '+v+'\n').join(''))
await writeFile(out+'/404.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Canary · Page unavailable</title><body style="font:18px system-ui;background:#f8f9f5;color:#182b23;margin:10vw"><img width="64" src="/canary.svg" alt=""><h1>Page unavailable</h1><p>Open the testnet demo to check a simulated reporting round.</p><a href="/">Return to Canary</a></body></html>`)
if(hasFilm)await film(out)
console.log('Static site built in site/ · local files only')
