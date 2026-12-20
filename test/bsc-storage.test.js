import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyStorage } from '../src/bsc-storage.js'
import { pilot,anchor,checkBsc } from '../src/bsc-example.js'
import sample from '../docs/example/bsc-storage.json' with {type:'json'}
const {meta}=pilot.board
test('WATCH storage | five controllers and balances are proven against one BSC root',async()=>{
  assert.deepEqual(await checkBsc(meta),{height:149367796,accounts:7,slots:24,seats:5})
})
for(const [label,edit] of [
  ['wrong root',s=>s.stateRoot=s.blockHash],
  ['relabelled block',s=>s.height--],
  ['seat substitution',s=>s.accounts[1]=s.accounts[2]],
  ['seat account proof substitution',s=>s.accounts[1].accountProof=s.accounts[2].accountProof],
  ['another balance path',s=>s.accounts[0].paths[5]=s.accounts[0].paths[7]],
  ['missing verifier',s=>s.accounts.pop()],
  ['controller path from a different seat',s=>s.accounts[1].paths[0]=s.accounts[2].paths[0]],
  ['missing supply path',s=>s.accounts[0].paths[0]=[]]
]){
  test('WATCH storage | rejects '+label, async()=>{
    const bad=structuredClone(sample)
    edit(bad)
    await assert.rejects(()=>verifyStorage(meta,bad,anchor))
  })
}
test('WATCH storage | authentic proofs with a re-labelled roster still fail',async()=>{
  const changed=structuredClone(meta)
  changed.members[0]='1'
  await assert.rejects(()=>verifyStorage(changed,sample,anchor),/Untrusted WATCH checkpoint/)
})
