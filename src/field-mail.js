// SPDX-License-Identifier: GPL-3.0-only
// The relay sees five fixed-size Compact JWEs. Proof validity and eligibility
// belong to the application after the entire batch has been opened.
import { CompactEncrypt, compactDecrypt, base64url, importJWK } from 'jose'

const BOX = 'canary/sealed/1'
const MIX = 'canary/mix/1'
const COUNT = 5
const SIZE = 1280
const OAEP = { name: 'RSA-OAEP', hash: 'SHA-256' }
const HEADER = { alg: 'RSA-OAEP-256', enc: 'A256GCM' }
const PREFIX = base64url.encode(JSON.stringify(HEADER))
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const fields = ['merkleTreeDepth', 'merkleTreeRoot', 'nullifier', 'message', 'scope', 'points']

function requireValid(condition) {
  if (!condition) throw new Error('Invalid sealed data')
}

function dataProperty(object, name) {
  const d = Object.getOwnPropertyDescriptor(object, name)
  return d?.enumerable && Object.hasOwn(d, 'value')
}

function object(value, names) {
  requireValid(value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) &&
    Reflect.ownKeys(value).length === names.length && names.every(k => dataProperty(value, k)))
}

function list(value, length) {
  requireValid(Array.isArray(value) && value.length === length &&
    Reflect.ownKeys(value).length === length + 1)
  for (let i = 0; i < length; i++) requireValid(dataProperty(value, i))
}

function decode(text, min, max = min) {
  requireValid(typeof text === 'string' && text.length >= min && text.length <= max &&
    /^[A-Za-z0-9_-]+$/.test(text))
  const bytes = base64url.decode(text)
  requireValid(base64url.encode(bytes) === text)
  return bytes
}

// A public key is the unpadded base64url JWK modulus. The exponent is fixed
// at 65537. This validates its encoding, not the identity of the recipient.
export function validKey(key) {
  try {
    const n = decode(key, 342)
    return n.length === 256 && n[0] >= 128 && (n[255] & 1) === 1
  } catch { return false }
}

function recipient(key) {
  requireValid(validKey(key))
  return importJWK({ kty: 'RSA', n: key, e: 'AQAB' }, HEADER.alg)
}

function checkSecret(secret) {
  requireValid(secret?.type === 'private' && secret.extractable === false &&
    secret.algorithm.name === OAEP.name && secret.algorithm.hash.name === OAEP.hash &&
    secret.algorithm.modulusLength === 2048 && base64url.encode(secret.algorithm.publicExponent) === 'AQAB' &&
    secret.usages.includes('decrypt'))
}

export async function createBox() {
  try {
    const { publicKey, privateKey } = await crypto.subtle.generateKey({
      ...OAEP, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1])
    }, false, ['encrypt', 'decrypt'])
    const { n, e } = await crypto.subtle.exportKey('jwk', publicKey)
    requireValid(e === 'AQAB' && validKey(n))
    checkSecret(privateKey)
    return { key: n, secret: privateKey }
  } catch { throw new Error('Cannot create mailbox') }
}

// An imported private key stays non-extractable. The caller must protect the
// original PKCS#8 material separately and keep it away from the relay.
export async function importBox(key, pkcs8) {
  try {
    const publicKey = await recipient(key)
    const secret = await crypto.subtle.importKey('pkcs8', decode(pkcs8, 1024, 2048), OAEP, false, ['decrypt'])
    checkSecret(secret)
    const challenge = 'Canary mailbox pairing v1'
    const ciphertext = await crypto.subtle.encrypt(OAEP, publicKey, encoder.encode(challenge))
    const plaintext = await crypto.subtle.decrypt(OAEP, secret, ciphertext)
    requireValid(decoder.decode(plaintext) === challenge)
    return secret
  } catch { throw new Error('Invalid mailbox key') }
}

function decimal(n) {
  requireValid(typeof n === 'string' && n.length <= 78 && /^(0|[1-9][0-9]*)$/.test(n) && BigInt(n) < 2n ** 256n)
  return n
}

function canonicalAction(action) {
  object(action, ['choice', 'proof'])
  const { choice, proof } = action
  requireValid(choice === 'report' || choice === 'pass')
  object(proof, fields)
  requireValid(proof.merkleTreeDepth === 5)
  list(proof.points, 8)
  return { choice, proof: {
    merkleTreeDepth: 5,
    merkleTreeRoot: decimal(proof.merkleTreeRoot),
    nullifier: decimal(proof.nullifier),
    message: decimal(proof.message),
    scope: decimal(proof.scope),
    points: Array.from({ length: 8 }, (_, i) => decimal(proof.points[i]))
  } }
}

function plaintext(pin, action) {
  requireValid(typeof pin === 'string' && /^0x[0-9a-f]{64}$/.test(pin))
  const text = JSON.stringify({ pin, action: canonicalAction(action) })
  // All allowed characters are ASCII. Spaces are legal JSON whitespace.
  requireValid(text.length <= SIZE)
  return encoder.encode(text.padEnd(SIZE, ' '))
}

export async function seal(key, pin, action) {
  try {
    const bytes = plaintext(pin, action)
    const body = await new CompactEncrypt(bytes).setProtectedHeader(HEADER).encrypt(await recipient(key))
    return { format: BOX, body }
  } catch { throw new Error('Cannot seal action') }
}

function bodies(values, wrapped) {
  list(values, COUNT)
  const result = Array.from({ length: COUNT }, (_, i) => {
    const value = values[i]
    if (wrapped) {
      object(value, ['format', 'body'])
      requireValid(value.format === BOX)
    }
    const body = wrapped ? value.body : value
    requireValid(typeof body === 'string' && body.length === 2142)
    const parts = body.split('.')
    requireValid(parts.length === 5 && parts[0] === PREFIX)
    decode(parts[1], 342)  // RSA-2048 encrypted key
    decode(parts[2], 16)   // 96-bit IV
    decode(parts[3], 1707) // 1280-byte ciphertext
    decode(parts[4], 22)   // 128-bit authentication tag
    return body
  })
  requireValid(new Set(result).size === COUNT)
  return result
}

export function mix(envelopes) {
  try {
    const shuffled = bodies(envelopes, true)
    const byte = new Uint8Array(1)
    for (let n = COUNT; n > 1; n--) {
      // Reject the incomplete interval to avoid modulo bias.
      do { crypto.getRandomValues(byte) } while (byte[0] >= 256 - 256 % n)
      const index = byte[0] % n
      const last = shuffled[n - 1]
      shuffled[n - 1] = shuffled[index]
      shuffled[index] = last
    }
    return { format: MIX, bodies: shuffled }
  } catch { throw new Error('Invalid sealed envelopes') }
}

async function openOne(secret, pin, body) {
  const { plaintext: bytes } = await compactDecrypt(body, secret, {
    keyManagementAlgorithms: [HEADER.alg], contentEncryptionAlgorithms: [HEADER.enc]
  })
  const text = decoder.decode(bytes)
  const payload = JSON.parse(text)
  object(payload, ['pin', 'action'])
  requireValid(payload.pin === pin && text === decoder.decode(plaintext(pin, payload.action)))
  return payload.action
}

export async function unseal(secret, pin, batch) {
  try {
    checkSecret(secret)
    object(batch, ['format', 'bodies'])
    requireValid(batch.format === MIX)
    const items = bodies(batch.bodies, false)
    // Finish all five operations before returning a single generic failure.
    const results = await Promise.allSettled(items.map(body => openOne(secret, pin, body)))
    requireValid(results.every(r => r.status === 'fulfilled'))
    const actions = results.map(r => r.value)
    requireValid(new Set(actions.map(a => a.proof.nullifier)).size === COUNT)
    return actions
  } catch { throw new Error('Cannot open sealed batch') }
}
