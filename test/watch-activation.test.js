// SPDX-License-Identifier: GPL-3.0-only
// Only synthetic public fixtures. Temporary files stay in this test directory.
import {after,mock,test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir,rmdir,stat,unlink,writeFile} from 'node:fs/promises'
import {id} from 'ethers'
import batch from '../docs/example/watch-batch.json' with {type:'json'}
import board from '../docs/example/watch-board.json' with {type:'json'}
import {activateWatch} from '../scripts/watch-activation.js'
import {LIVE_WATCH} from '../src/watch.js'

const offline=mock.method(globalThis,'fetch',()=>assert.fail('Offline test only'))
after(async()=>{
  await globalThis.curve_bn128?.terminate()
  assert.equal(offline.mock.callCount(),0)
})

const tx=id('mock deployment')
const other=id('another deployment')
const meta={...board.meta,mode:LIVE_WATCH,ledger:{
  ...board.meta.ledger,tx,height:150000000,blockHash:id('mock block')
}}
const expected=['deployment-tx.json','live-receipt.json','live.json']

async function fixture(t){
  const folder=await mkdtemp(new URL('./.watch-activation-',import.meta.url))
  const path=file=>folder+'/'+file
  const files=async()=> (await readdir(folder)).sort()
  t.after(async()=>{
    for(const file of await files())await unlink(path(file))
    await rmdir(folder)
  })
  const checked=mock.fn(async(b,hash)=>{
    assert.deepEqual(b,batch)
    assert.equal(hash,tx)
    return structuredClone(meta)
  })
  return {
    path,files,checked,
    read:async file=>JSON.parse(await readFile(path(file),'utf8')),
    create:(file,value)=>writeFile(path(file),JSON.stringify(value),{flag:'wx',mode:0o600}),
    activate:(hash=tx,verify=checked)=>activateWatch(folder,batch,hash,verify)
  }
}

test('Activation | identical retries reverify and retain prior files, missing outputs are rebuilt',async t=>{
  const f=await fixture(t)
  await f.create('deployment-tx.json',{tx})
  const anchor=await f.activate()
  assert.equal(anchor.size,0)
  assert.deepEqual(await f.files(),expected)
  assert.deepEqual((await f.read('live.json')).board.meta,meta)
  assert.deepEqual(await f.read('live-receipt.json'),anchor)
  const original=await Promise.all(expected.map(file=>stat(f.path(file))))
  assert.deepEqual(await f.activate(),anchor)
  for(const [i,file] of expected.entries()){
    const info=await stat(f.path(file))
    assert.equal(info.mode&0o777,0o600)
    assert.equal(info.ino,original[i].ino)
    assert.equal(info.mtimeMs,original[i].mtimeMs)
  }
  for(const file of ['live-receipt.json','live.json']){
    await unlink(f.path(file))
    assert.deepEqual(await f.activate(),anchor)
    assert.deepEqual(await f.files(),expected)
  }
  assert.equal(f.checked.mock.callCount(),4)
})

test('Activation | interrupted verification cannot publish an unverified log or a mismatched transaction',async t=>{
  const f=await fixture(t)
  await f.create('deployment-tx.json',{tx})
  await assert.rejects(f.activate(other),/Conflicting activation/)
  assert.equal(f.checked.mock.callCount(),0)
  await assert.rejects(f.activate(tx,async()=>{throw Error('offline')}),/offline/)
  await assert.rejects(f.activate(tx,async()=>board.meta),/Unexpected deployment/)
  assert.deepEqual(await f.files(),['deployment-tx.json'])
  assert.deepEqual(await f.read('deployment-tx.json'),{tx})
})

test('Activation | a conflicting receipt prevents any new writes, even after a successful recheck',async t=>{
  const f=await fixture(t)
  const conflict={size:1,pin:id('other pin'),head:other}
  await f.create('live-receipt.json',conflict)
  await assert.rejects(f.activate(),/Conflicting activation/)
  assert.deepEqual(await f.files(),['live-receipt.json'])
  assert.deepEqual(await f.read('live-receipt.json'),conflict)
})

test('Activation | concurrent identical manual retries converge and retain the original checkpoint',async t=>{
  const f=await fixture(t)
  const [a,b]=await Promise.all([f.activate(),f.activate()])
  assert.deepEqual(a,b)
  assert.deepEqual(await f.files(),expected)
  assert.deepEqual(await f.read('deployment-tx.json'),{tx})
  const conflicting=structuredClone(meta)
  conflicting.ledger.blockHash=other
  await assert.rejects(f.activate(tx,async()=>conflicting),/Conflicting activation/)
  assert.deepEqual((await f.read('live.json')).board.meta,meta)
  assert.deepEqual(await f.read('live-receipt.json'),a)
})
