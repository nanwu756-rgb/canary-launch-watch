import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { checkEvidence } from './evidence.js'
import { store } from './store.js'
import { requireThat, exactFields } from '../src/policy.js'
import vite from '../vite.config.js'

const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',txt:'text/plain',
  wasm:'application/wasm',zkey:'application/octet-stream',woff:'font/woff',woff2:'font/woff2'}
async function body(req) {
  const chunks=[]
  let size=0
  for await(const block of req){
    size+=block.length
    requireThat(size<=8192,'Request too large')
    chunks.push(block)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function serve({port=43181,filename=':memory:',allowEOA=false}={}) {
  const host='127.0.0.1:'+port
  const origin='http://'+host
  await checkEvidence()
  const rooms=store(filename,{origin,allowEOA})
  const server=createServer(async (req,res)=>{
    for(const [k,v] of Object.entries(vite.preview.headers)) res.setHeader(k,v)
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Cache-Control','no-store')
    function json(status,obj) {
      res.writeHead(status,{'content-type':'application/json'})
      res.end(JSON.stringify(obj))
    }
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin))
      return json(403,{error:'Local clients only'})
    if(req.url.startsWith('/api/')){
      try {
        if(req.method==='GET' && req.url==='/api/evidence') return json(200,await checkEvidence())
        const match=/^\/api\/rooms(?:\/(0x[a-f0-9]{64})(?:\/(enroll|report|challenge))?)?$/.exec(req.url)
        if (!match) return json(404,{error:'Unknown endpoint'})
        const [,id,action]=match
        if(req.method==='GET' && id && !action) return json(200,await rooms.view(id))
        if(req.method!=='POST' || req.headers.origin!==origin || req.headers['content-type']!=='application/json' ||
          req.headers.cookie || req.headers.authorization)
          return json(403,{error:'Invalid request origin or format'})
        const data=await body(req)
        if(!id) {
          exactFields(data,['seats','mode'])
          return json(201,rooms.create(data.seats,data.mode))
        }
        if(action==='enroll') return json(201,await rooms.enroll(id,data))
        if(action==='challenge') return json(200,rooms.ticket(id,data))
        if(action==='report') return json(201,await rooms.report(id,data))
        return json(405,{error:'Use GET'})
      } catch(e) {
        const safe=['Duplicate nullifier','Duplicate enrollment','Invitation invalid or used','Wallet enrollment disabled',
          'Room not found','Enrollment is still open','Invalid possession proof','Wrong domain or statement',
          'Wrong membership root or depth','Invalid zero-knowledge proof','Unexpected fields','Use 3 to 8 seats']
        const msg=safe.includes(e.message)?e.message:'Request rejected'
        return json(msg==='Duplicate nullifier'?409:400,{error:msg})
      }
    }
    const path=req.url==='/'?'/room.html':req.url
    if(req.method!=='GET' || !/^\/(?:assets\/)?[\w.-]+\.(?:html|js|css|svg|txt|woff2?|wasm|zkey)$/.test(path))
      return json(404,{error:'File not found'})
    try{
      const bytes=await readFile(new URL('../dist'+path,import.meta.url))
      res.writeHead(200,{'content-type':mime[path.split('.').at(-1)]})
      res.end(bytes)
    } catch {return json(404,{error:'Build the app first'})}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  return { server, origin, close:()=>new Promise(resolve=>server.close(()=>{rooms.close();resolve()})) }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  await mkdir('.local',{recursive:true,mode:0o700})
  const instance=await serve({filename:'.local/rooms.sqlite'})
  console.log('Canary rooms · '+instance.origin+' · wallet enrollment disabled')
}
