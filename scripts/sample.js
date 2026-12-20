import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { loadArtifacts } from '../src/artifacts.js'
import { session } from '../src/session.js'
import { HOSTS } from '../src/policy.js'
import { audit } from '../src/audit.js'

try {
  const demo = session(await loadArtifacts(name => readFile('public/' + name)))
  await demo.seed()
  await demo.submit(0, HOSTS[0])
  const log = demo.board()
  const result = await audit(log, demo.p.pin)
  await mkdir('.local', {recursive:true})
  await writeFile('.local/sample.json', JSON.stringify(log, null, 2))
  console.log('Generated a synthetic, local four-proof log. Check this session with')
  console.log('npm run verify -- .local/sample.json', result.pin, result.digest, '--evm')
} finally {
  await globalThis.curve_bn128?.terminate()
}
