import { Identity, Group, generateProof, verifyProof } from '@semaphore-protocol/core'
const ids = Array.from({ length: 32 }, () => new Identity())
const group = new Group(ids.map(i => i.commitment))
const t = performance.now()
const proof = await generateProof(ids[0], group, 1n, 42n, 5, {
  wasm: 'public/semaphore-5.wasm', zkey: 'public/semaphore-5.zkey'
})
const valid = await verifyProof(proof)
const changed = await verifyProof({ ...proof, message: '2' })
console.log({valid, changed, ms: performance.now()-t})
process.exit(valid && !changed ? 0:1)
