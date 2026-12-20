// Offline judge path. Never ingest wallet or participant secrets.
import assert from 'node:assert/strict'
import { stat,readFile } from 'node:fs/promises'
import { verifyField } from '../src/field.js'
import { makeEvmVerifier } from './evm.js'
const file=process.argv[2]||'docs/example/field-bench.json'
try{
  assert((await stat(file)).size<=65536)
  const bundle=JSON.parse(await readFile(file,'utf8'))
  const result=await verifyField(bundle)
  const solidity=await verifyField(bundle,await makeEvmVerifier())
  assert.deepEqual(result,solidity)
  console.log(JSON.stringify({scope:result.mode==='bench'?'Automated rehearsal on one machine':'Witness session. Human attendance requires external observation.',
    engines:['Semaphore SDK','Solidity in memory'],...result},null,2))
}catch{console.error('Rejected. Supply a complete field receipt from the agreed session.');process.exitCode=1}
finally{await globalThis.curve_bn128?.terminate()}
