// SPDX-License-Identifier: GPL-3.0-only
// node scripts/field-build.js [--test | public-offer.json]
// Build on an offline machine. No repository-wide Vite config, .env, public/
// copying, worker artifacts, or server modules are needed to package this page.
import { createHash } from 'node:crypto'
import { mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Script } from 'node:vm'
import { build } from 'vite'
import { loadArtifacts } from '../src/artifacts.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const sha256 = (s, format = 'hex') => createHash('sha256').update(s).digest(format)
const htmlText = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const check = (test, why) => { if (!test) throw Error(why) }
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))

async function publicInvite(filename) {
  const permitted = path => /\.json$/i.test(path) && !/(^|\/)\.local\/watch(?:\/|$)/i.test(path)
  check(permitted(resolve(filename)), 'Expected a public invitation JSON file')
  const path = await realpath(filename)
  const info = await stat(path)
  check(permitted(path) && info.isFile() && info.size <= 32768, 'Expected a small public invitation JSON file')
  let offer
  try { offer = JSON.parse(await readFile(path, 'utf8')) } catch { throw Error('Invalid invitation JSON') }
  check(exact(offer, ['format', 'mode', 'round', 'key', 'grants']) &&
    offer.format === 'canary/field/1' && ['bench', 'witness'].includes(offer.mode) &&
    typeof offer.round === 'string' && /^0x[\da-fA-F]{64}$/.test(offer.round) &&
    typeof offer.key === 'string' && /^[\w-]{342}$/.test(offer.key) &&
    Buffer.from(offer.key, 'base64url').toString('base64url') === offer.key &&
    Array.isArray(offer.grants) && offer.grants.length === 5, 'Invalid public invitation fields')
  const uint = n => typeof n === 'string' && /^(0|[1-9]\d{0,77})$/.test(n) && BigInt(n) < 2n ** 256n
  for (const grant of offer.grants) {
    check(exact(grant, ['merkleTreeDepth', 'merkleTreeRoot', 'nullifier', 'message', 'scope', 'points']) &&
      grant.merkleTreeDepth === 5 && [grant.merkleTreeRoot, grant.nullifier, grant.message, grant.scope].every(uint) &&
      Array.isArray(grant.points) && grant.points.length === 8 && grant.points.every(uint),
    'Expected five complete public Semaphore proofs')
  }
  const { verifyOffer } = await import('../src/field.js')
  try {
    const session = await verifyOffer(structuredClone(offer))
    check(typeof session === 'string' && /^0x[0-9a-f]{64}$/.test(session), 'Invitation rejected')
  } catch {
    throw Error('Public invitation verification failed')
  } finally {
    await globalThis.curve_bn128?.terminate()
  }
  return offer
}

function browserEntry(directory) {
  const input = '\0canary-field-entry'
  const webCrypto = '\0canary-field-webcrypto'
  const offline = '\0canary-field-offline'
  const buffer = fileURLToPath(import.meta.resolve('buffer/index.js'))
  return {
    name: 'canary-field-browser', enforce: 'pre',
    resolveId(id) {
      if (id === 'canary-field-entry') return input
      if (id === '@zk-kit/artifacts') return offline
      if (/^(node:)?buffer$/.test(id)) return buffer
      if (/^(node:)?crypto$/.test(id)) return webCrypto
    },
    load(id) {
      if (id === input) return ['field.css', 'field-ui.js']
        .map(name => 'import ' + JSON.stringify(join(directory, name))).join(';')
      // Fail closed if a future caller forgets to pass the embedded files.
      if (id === offline) return `
        export const Project = { SEMAPHORE: 'semaphore' }
        export function maybeGetSnarkArtifacts(){ throw Error('Missing offline proving files') }`
      if (id === webCrypto) return `
        export const webcrypto = globalThis.crypto
        export const getRandomValues = a => webcrypto.getRandomValues(a)
        export const randomFillSync = getRandomValues
        export const randomBytes = n => getRandomValues(new Uint8Array(n))
        export default {webcrypto, getRandomValues, randomFillSync, randomBytes}`
      if (!id.startsWith('/')) return
      const file = relative(root, id.split('?')[0])
      check(/^(src|docs|node_modules|\.local\/field-build-test)\//.test(file) &&
        !/\.(wasm|zkey|pem|key|env)$/i.test(file), 'Disallowed field bundle dependency')
    },
  }
}

async function bundle(directory) {
  const output = await build({
    root, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
    plugins: [browserEntry(directory)], resolve: { conditions: ['browser', 'module', 'production'] },
    build: {
      write: false, target: 'es2022', minify: 'esbuild', sourcemap: false, reportCompressedSize: false,
      assetsInlineLimit: 0, modulePreload: false, cssCodeSplit: false,
      rollupOptions: {
        input: 'canary-field-entry',
        output: { format: 'iife', inlineDynamicImports: true, name: 'CanaryField' },
      },
    },
  })
  const chunks = output.output.filter(o => o.type === 'chunk')
  const sheets = output.output.filter(o => o.type === 'asset' && o.fileName.endsWith('.css'))
  check(chunks.length === 1 && sheets.length === 1 && output.output.length === 2,
    'Expected one script and one stylesheet without external assets')
  const [chunk] = chunks
  check(!chunk.imports.length && !chunk.dynamicImports.length && !chunk.referencedFiles.length,
    'Unbundled JavaScript dependency')
  check(!chunk.moduleIds.some(id => id.includes('browser-external') || /index\.node\.[cm]?js$/.test(id)),
    'Node-only dependency reached browser build')
  const css = String(sheets[0].source)
  check(!/@import\b|url\s*\(|<\/style/i.test(css), 'External or unsafe field stylesheet')
  return { css, js: chunk.code }
}

const licenseDialog = `
  const notices = document.querySelector('#canary-notices')
  document.addEventListener('click', event => {
    if (event.target.closest?.('#licenses')) {
      event.preventDefault()
      if (!notices.open) notices.showModal()
    }
  })
  notices.querySelector('button').addEventListener('click', () => notices.close())
`

export async function renderField(directory = join(root, 'src'), invitationFile) {
  const offer = invitationFile ? await publicInvite(invitationFile) : null
  const svg = async name => 'data:image/svg+xml;base64,' + (await readFile(join(root, 'public', name))).toString('base64')
  const [{ css, js }, logo, lookout, notices, files] = await Promise.all([
    bundle(directory), svg('canary.svg'), svg('lookout.svg'), readFile(join(root, 'public/THIRD-PARTY.txt'), 'utf8'),
    loadArtifacts(name => readFile(join(root, 'public', name))),
  ])
  const proving = { wasm: files.wasm.toString('base64'), zkey: files.zkey.toString('base64') }
  const script = (`window.CANARY_INVITE=${JSON.stringify(offer)};window.CANARY_LOGO="${logo}";\n` +
    `window.CANARY_PROVING=${JSON.stringify(proving)};\n` +
    `(()=>{${licenseDialog}})();\n` + js).replace(/\r\n?/g, '\n').replace(/<\/script/gi, '<\\/script')
  new Script(script) // Parse the classic script without running the browser application.
  const csp = `default-src 'none'; script-src 'sha256-${sha256(script, 'base64')}' 'wasm-unsafe-eval'; ` +
    "style-src 'unsafe-inline'; img-src data:; worker-src blob:; connect-src 'none'; " +
    "form-action 'none'; base-uri 'none'"
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Canary · 现场核验</title>
<link rel="icon" href="${logo}">
<style>${css}
body{--lookout:url("${lookout}")}
#canary-notices{box-sizing:border-box;width:min(92vw,760px);max-height:82vh;margin:auto;padding:0;color:#162820;background:#fffdf5;border:1px solid #162820;border-radius:18px}
#canary-notices::backdrop{background:#10231f91}
#canary-notices>div{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;background:#fffdf5;border-bottom:1px solid #dcded4}
#canary-notices button{cursor:pointer;border:0;background:transparent;font-size:26px;color:inherit;padding:4px 10px}
#canary-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:20px;font:13px/1.55 monospace}
</style></head><body>
<div id="app"></div>
<dialog id="canary-notices" aria-labelledby="canary-notices-title"><div><strong id="canary-notices-title">第三方许可</strong><button type="button" aria-label="关闭">×</button></div><pre>${htmlText(notices)}</pre></dialog>
<script>${script}</script>
</body></html>\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    check(process.argv.length <= 3, 'Usage: node scripts/field-build.js [--test | public-offer.json]')
    const test = process.argv[2] === '--test'
    const html = await renderField(join(root, 'src'), test ? undefined : process.argv[2])
    const dir = join(root, test ? '.local/field-test' : process.argv[2] ? '.local/field-kit' : '.local/field-reader')
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'Canary.html'), html)
    await writeFile(join(dir, 'SHA256.txt'), sha256(html) + '  Canary.html\n')
    console.log('Built ' + relative(root, dir) + '/Canary.html and SHA256.txt')
  } catch (error) {
    console.error('Field build failed:', error.message)
    process.exitCode = 1
  }
}
