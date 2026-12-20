import { session } from './session.js'
import { audit, check } from './audit.js'
import { loadArtifacts } from './artifacts.js'
import { requireThat, digest } from './policy.js'

let demo
async function run({ op, index, host, bundle, pin }) {
  if (op === 'start') {
    const artifacts = await loadArtifacts(async name => {
      const response = await fetch('/' + name, { credentials: 'omit' })
      if (!response.ok) throw new Error('Missing local proof file')
      return new Uint8Array(await response.arrayBuffer())
    })
    demo = session(artifacts)
    await demo.seed()
  } else if (op === 'submit') {
    await demo.submit(index, host)
  } else if (op === 'audit') {
    return audit(bundle, pin)
  } else if (op === 'challenge') {
    // Keep policy and all public fields intact, swap only the mathematical proof.
    const { records } = demo.board()
    const changed = structuredClone(records[0])
    changed.proof.points = records[1].proof.points
    const used = new Set()
    await check(demo.p, records[0], used)
    const results = []
    for (const [record, set] of [[records[0], used], [changed, new Set()]]) {
      try { await check(demo.p, record, set); results.push('Unexpected acceptance') }
      catch (e) { results.push(e.message) }
    }
    requireThat(results[0] === 'Duplicate nullifier' && results[1] === 'Invalid zero-knowledge proof', 'Challenge failed')
    return results
  } else throw new Error('Unknown operation')
  const board = demo.board()
  return { board, root: demo.p.root, pin: demo.p.pin, hash: digest(board), launch: demo.p.launch }
}

self.onmessage = async ({ data }) => {
  try { self.postMessage({ ok: true, result: await run(data) }) }
  catch (e) { self.postMessage({ ok: false, message: e.message }) }
}
