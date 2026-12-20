// Local exercise author. Uses only the five project-created, synthetic WATCH
// credentials. No wallet/provider, signature request, outgoing transfer or post.
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { randomBytes, generateKeyPairSync } from 'node:crypto'
import { getBytes,hexlify } from 'ethers'
import { Identity } from '@semaphore-protocol/core'
import { pilot } from '../src/bsc-example.js'
import { issueOffer,sessionId } from '../src/field.js'
import { loadArtifacts } from '../src/artifacts.js'
import { importBox } from '../src/field-mail.js'
import assert from 'node:assert/strict'

const [name,mode,...other]=process.argv.slice(2)
try{
  assert(name&&/^[A-Za-z0-9_-]{1,45}$/.test(name)&&['bench','witness'].includes(mode)&&!other.length,'Use field:prepare -- SESSION bench|witness')
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
  const key=publicKey.export({format:'jwk'}).n
  const pkcs8=privateKey.export({format:'der',type:'pkcs8'}).toString('base64url')
  await importBox(key,pkcs8)
  const round=hexlify(randomBytes(32))
  const ids=[]
  for(let i=1;i<=5;i++){
    const x=JSON.parse(await readFile('.local/watch/first-pilot/seat-'+i+'-PRIVATE.json','utf8'))
    const id=new Identity(getBytes(x.seed))
    if(x.round!==pilot.batch.round||!pilot.board.meta.members.includes(String(id.commitment)))throw Error()
    ids.push(id)
  }
  const files=await loadArtifacts(n=>readFile('public/'+n))
  const offer=await issueOffer(ids,mode,round,key,files)
  const dir='.local/field/'+name
  await mkdir('.local/field',{recursive:true,mode:0o700})
  await mkdir(dir,{mode:0o700})
  const save=(n,data)=>writeFile(dir+'/'+n+'.json',JSON.stringify(data)+'\n',{mode:0o600,flag:'wx'})
  await save('HOST-PRIVATE',{format:'canary/host/1',session:sessionId(offer),pkcs8})
  await save('invite',offer)
  console.log('Five offline sponsorship proofs verified.',mode,sessionId(offer))
  console.log('Prepare participant page with npm run field:build -- '+dir+'/invite.json')
  console.log('Never share HOST-PRIVATE.json. No on-chain change.')
}catch(e){
  console.error(e.code==='EEXIST'?'Choose an unused session name.':'Local preparation unavailable. Only the original exercise operator can create new invitations.')
  process.exitCode=1
}finally{await globalThis.curve_bn128?.terminate()}
