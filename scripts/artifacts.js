import { readFile, writeFile } from 'node:fs/promises'
import { loadArtifacts } from '../src/artifacts.js'

const missing = []
const files = await loadArtifacts(async name => {
  try { return await readFile('public/' + name) }
  catch (e) { if (e.code !== 'ENOENT') throw e }
  missing.push(name)
  const url = 'https://snark-artifacts.pse.dev/semaphore/4.13.0/' + name
  console.log('Downloading', url)
  const result = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(60000) })
  if (!result.ok) throw new Error('Cannot download ' + name + ' HTTP ' + result.status)
  return new Uint8Array(await result.arrayBuffer())
})
for (const name of missing) await writeFile('public/'+name, files[name.split('.').at(-1)], {flag:'wx'})
console.log('Both depth-5 files match the pinned SHA-256 values.')
