import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import {execFileSync,execFile} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {isDeepStrictEqual,promisify} from 'node:util'
import {keccak256} from 'ethers'
import {launch} from '../src/room-policy.js'
import {requireThat} from '../src/policy.js'
import {localWatch,initData} from './watch-evm.js'
import {publishNew} from './watch-activation.js'

const [name,...options]=process.argv.slice(2)
requireThat(name&&/^[A-Za-z0-9_-]{1,48}$/.test(name)&&(!options.length||options.length===1&&options[0]==='--wallet'),
  'Use npm run watch:desk -- NAME [--wallet]')
const enabled=options[0]==='--wallet'
const base='.local/watch/'+name
const batch=JSON.parse(await readFile(base+'/rehearsal.json','utf8')).batch
const plan=JSON.parse(await readFile(base+'/plan.json','utf8'))
try{
  const meta=await localWatch(batch)
  const data=initData(batch)
  requireThat(isDeepStrictEqual(plan,{chainId:97,action:'Contract creation only',asset:'WATCH',seats:batch.entries.length,
    value:'0x0',round:batch.round,openFourReference:launch.token,creationHash:keccak256(data),
    runtimeHash:meta.ledger.runtimeHash,bytes:(data.length-2)/2,data}),'Plan does not match recompiled input')
  if(enabled){
    try{await readFile(base+'/live.json');throw Error('Already activated')}
    catch(e){if(e.code!=='ENOENT')throw e}
    try{await readFile(base+'/deployment-tx.json');throw Error('Previously submitted. Verify that transaction before retrying.')}
    catch(e){if(e.code!=='ENOENT')throw e}
    execFileSync(process.execPath,['scripts/watch.js','review',name],{stdio:'inherit'})
  }
}finally{await globalThis.curve_bn128?.terminate()}
const host='127.0.0.1:43183'
const path='/'+randomBytes(18).toString('hex')
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Canary · Deployment review</title><style>
*{box-sizing:border-box}body{font:16px/1.55 system-ui;background:#f7f8f4;color:#182b23;padding:24px 10px}main{margin:auto;max-width:720px}
h1{font-size:32px;letter-spacing:-.04em;line-height:1.1}section{border-radius:20px;padding:22px 25px;background:white;border:1px solid #dce4dc;margin:18px 0}
b{color:#166146}header{background:#ffe16b;padding:18px 25px;border-radius:20px}code{display:block;overflow-wrap:anywhere;font-size:14px;padding:6px 0}
input,button{display:block;font:inherit;border:1px solid #bdd2c1;border-radius:10px;padding:10px 14px;margin:10px 0;width:100%}button{font-weight:650;background:#182b23;color:white;cursor:pointer}button:disabled{opacity:.45}
#status{white-space:pre-wrap;overflow-wrap:anywhere}
</style><main><header><strong>CANARY · BSC TESTNET 97</strong><h1>核对 ${plan.seats} 个 WATCH 试点席位</h1>
仅部署 1 笔合约 · 转账 0 tBNB · 另付测试网燃气费</header>
<section><b>已在本机重新编译 · ${plan.bytes.toLocaleString('en-US')} bytes</b>
<p>部署地址、${plan.seats} 份报名承诺和证明将永久公开。每个合约席位获得一枚不可转让的测试凭证。无需购币或代币授权。</p>
<strong>创建数据哈希</strong><code>${plan.creationHash}</code>
<strong>MORE 分叉的 OpenFour 参考代币</strong><code>${plan.openFourReference}</code>
<strong>试点批次</strong><code>${plan.round}</code></section>
<section>${enabled?`<strong>请使用已有 tBNB 的专用测试钱包。</strong><p>手动切换到 BSC 测试网 97 后再连接。钱包服务商会看到地址及部署数据。请在钱包里复核网络、转账金额和燃气上限。钱包返回的交易哈希将交给本机服务，自动向两个节点查询确认结果。</p>
<button id="connect" disabled>连接专用测试钱包并估算燃气</button>
<div id="status" role="status"></div>
<div id="approval" hidden><label>同意公开部署时输入 WATCH 97<input id="confirm" autocomplete="off"></label>
<button id="submit" disabled>在钱包中复核并确认这一笔部署</button></div><script type="module" src="${path}/desk.js"></script>`:
'<b>Review only · Wallet disabled</b><p>No wallet requests, chain calls or transaction controls are available in this mode.</p>'}</section></main></html>`
const order=enabled?await readFile('scripts/watch-order.js','utf8'):''
let recorded=null
function script(){
  return order+`
mountDesk({
  plan:${JSON.stringify(plan)},path:${JSON.stringify(path)},name:${JSON.stringify(name)},
  recorded:${JSON.stringify(recorded)},document,storage:localStorage,getProvider:()=>window.ethereum,
  fetch:window.fetch.bind(window),wait:ms=>new Promise(resolve=>setTimeout(resolve,ms))
})`
}
let state={state:'waiting'}
async function activate(tx){
  for(const pause of [5500,10500,18000]){
    await sleep(pause)
    try{
      await promisify(execFile)(process.execPath,['scripts/watch.js','activate',name,tx],{timeout:150000})
      const live=JSON.parse(await readFile(base+'/live.json','utf8'))
      if(live.board.meta.ledger.tx!==tx)throw Error('Unexpected receipt')
      state={state:'verified',token:live.board.meta.ledger.token}
      console.log('Verified WATCH deployment and allocation.',state.token)
      return
    }catch{ /* An RPC may lag. Never send, replace or retry a transaction. */ }
  }
  state={state:'unconfirmed'}
  console.log('Unable to confirm automatically. Retain the hash for a read-only retry.')
}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(enabled&&req.headers.host===host&&req.url===path+'/receipt'&&req.method==='POST'&&
      req.headers.origin==='http://'+host&&req.headers['content-type']==='text/plain'&&req.headers['content-length']==='66'){
    try{
      let tx=''
      for await(const chunk of req)tx+=chunk.toString('utf8')
      requireThat(/^0x[a-fA-F0-9]{64}$/.test(tx)&&state.state==='waiting','Invalid receipt')
      tx=tx.toLowerCase()
      await publishNew(base+'/deployment-tx.json',{tx})
      recorded=tx
      state={state:'checking'}
      res.writeHead(202);res.end();void activate(tx)
    }catch{res.writeHead(409);res.end()}
    return
  }
  if(req.method==='GET'&&req.headers.host===host){
    if(enabled&&req.url===path+'/status'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(state));return}
    if(req.url===path){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return}
    if(enabled&&req.url===path+'/desk.js'){res.writeHead(200,{'content-type':'text/javascript'});res.end(script());return}
  }
  res.writeHead(404);res.end()
})
server.listen(43183,'127.0.0.1',()=>console.log('Canary · '+(enabled?'operator approval required':'review only')+' · http://'+host+path))
