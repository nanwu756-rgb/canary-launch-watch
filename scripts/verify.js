import { stat, readFile } from 'node:fs/promises'
import { audit } from '../src/audit.js'
import { digest, requireThat } from '../src/policy.js'

try {
  const [file, pin, hash, engine] = process.argv.slice(2)
  requireThat(file && pin && hash && (!engine || engine === '--evm'),
    'Usage: npm run verify -- FILE POLICY_PIN LOG_DIGEST [--evm]')
  const info = await stat(file)
  requireThat(info.isFile() && info.size <= 262144, 'Expected a log up to 256 KiB')
  const data = JSON.parse(await readFile(file, 'utf8'))
  requireThat(digest(data) === hash, 'Log digest mismatch')
  const result = await audit(data, pin)
  if (engine) {
    const { makeEvmVerifier } = await import('./evm.js')
    await audit(data, pin, await makeEvmVerifier())
  }
  console.log(JSON.stringify({ mode:'synthetic / local', engines: engine ? ['SDK','Solidity in memory'] : ['SDK'], ...result }, null, 2))
} catch (e) {
  console.error('Rejected:',e.message)
  process.exitCode = 1
} finally {
  await globalThis.curve_bn128?.terminate()
}
