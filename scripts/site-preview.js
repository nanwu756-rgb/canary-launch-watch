// SPDX-License-Identifier: GPL-3.0-only
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readFile,readdir,lstat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {extname} from 'node:path'
import config from '../vite.config.js'
export const siteHeaders={
  ...config.preview.headers,
  'Content-Security-Policy':config.preview.headers['Content-Security-Policy']+"; media-src 'self' blob:",
  'X-Frame-Options':'DENY',
  'Cross-Origin-Opener-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cache-Control':'no-cache, no-transform'
}
const types={'.js':'text/javascript','.woff2':'font/woff2','.woff':'font/woff','.wasm':'application/wasm',
  '.zkey':'application/octet-stream','.html':'text/html; charset=utf-8','.css':'text/css',
  '.mp4':'video/mp4','.vtt':'text/vtt; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.zip':'application/zip'}

// Mirror a directory-root host with extensionless HTML, explicit 404 and no SPA fallback.
export async function preview(port=43186,folder='site'){
  const files=new Map()
  for(const name of await readdir(folder,{recursive:true})){
    if(!/^(?:assets\/)?[a-zA-Z0-9_-]+(?:\.(?:en|zh))?\.[a-zA-Z0-9]+$/.test(name)||!types[extname(name)])continue
    const path=folder+'/'+name
    if((await lstat(path)).isFile())files.set('/'+name,await readFile(path))
  }
  const server=createServer((req,res)=>{
    const pathname=req.url.split('?')[0]
    for(const [key,value] of Object.entries(siteHeaders))res.setHeader(key,value)
    if(req.headers.host!=='127.0.0.1:'+server.address().port||!['GET','HEAD'].includes(req.method)){
      res.writeHead(403).end()
      return
    }
    if(/^\/(signal|moderator|pilot|index|film)\.html$/.test(pathname)){
      res.writeHead(308,{location:pathname==='/index.html'?'/':pathname.slice(0,-5)}).end()
      return
    }
    const key=pathname==='/'?'/index.html':files.has(pathname+'.html')?pathname+'.html':pathname
    const valid=files.has(key)
    const resource=valid?key:'/404.html'
    const data=files.get(resource)
    if(valid&&resource.endsWith('.mp4')){
      res.setHeader('Accept-Ranges','bytes')
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
      if(range){
        const start=Number(range[1]),end=Math.min(data.length-1,range[2]?Number(range[2]):data.length-1)
        if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return}
        res.writeHead(206,{'Content-Type':'video/mp4','Content-Length':end-start+1,
          'Content-Range':'bytes '+start+'-'+end+'/'+data.length})
        res.end(req.method==='HEAD'?undefined:data.subarray(start,end+1))
        return
      }
    }
    res.writeHead(valid?200:404,{'Content-Type':types[extname(resource)],'Content-Length':data.length})
    res.end(req.method==='HEAD'?undefined:data)
  })
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  await preview()
  console.log('Canary · http://127.0.0.1:43186/ · Loopback only, Ctrl+C to stop')
}
