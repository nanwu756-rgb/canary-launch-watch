// SPDX-License-Identifier: GPL-3.0-only
// Publish only fully written files. A retry revalidates the transaction and
// reuses matching outputs. It never replaces a recorded hash, log or receipt.
import {randomUUID} from 'node:crypto'
import {link,readFile,stat,unlink,writeFile} from 'node:fs/promises'
import {isDeepStrictEqual} from 'node:util'
import {requireThat} from '../src/policy.js'
import {LIVE_WATCH} from '../src/watch.js'
import {auditWatch,bundleFor} from '../src/watch-bundle.js'

async function existing(file){
  let info
  try{info=await stat(file)}
  catch(e){if(e.code==='ENOENT')return undefined;throw e}
  requireThat(info.isFile()&&info.size<=131072,'Invalid activation record')
  return JSON.parse(await readFile(file,'utf8'))
}

async function matches(file,expected){
  const prior=await existing(file)
  if(prior===undefined)return false
  requireThat(isDeepStrictEqual(prior,expected),'Conflicting activation record: '+file.split('/').at(-1))
  return true
}

// A hard link is atomic and cannot replace a destination created concurrently.
// An interrupted process may leave a temp file, never a partially written target.
export async function publishNew(file,value){
  const temp=file+'.'+randomUUID()+'.tmp'
  await writeFile(temp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
  try{await link(temp,file)}finally{await unlink(temp)}
}

export async function activateWatch(folder,batch,tx,checked){
  const transaction=folder+'/deployment-tx.json'
  const log=folder+'/live.json'
  const receipt=folder+'/live-receipt.json'
  await matches(transaction,{tx})
  const prior=await existing(log)
  if(prior!==undefined)requireThat(prior?.board?.meta?.ledger?.tx===tx,'Different WATCH deployment recorded')

  const meta=await checked(batch,tx)
  requireThat(meta.mode===LIVE_WATCH&&meta.ledger.tx===tx,'Unexpected deployment checkpoint')
  const live=bundleFor(batch,meta)
  const {anchor}=await auditWatch(live)
  const outputs=[[transaction,{tx}],[log,live],[receipt,anchor]]
  // Detect existing conflicts before filling any gaps.
  const missing=[]
  for(const [file,value] of outputs){
    if(!await matches(file,value))missing.push([file,value])
  }
  for(const [file,value] of missing){
    try{await publishNew(file,value)}
    catch(e){if(e.code!=='EEXIST'||!await matches(file,value))throw e}
  }
  return anchor
}
