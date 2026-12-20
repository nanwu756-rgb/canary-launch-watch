// SPDX-License-Identifier: GPL-3.0-only
// Local transport tests use synthetic proof fields. No claim of ZK validity.
import { before, after, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { base64url, CompactEncrypt, compactDecrypt, importJWK } from 'jose'
import { createBox, importBox, validKey, seal, mix, unseal } from '../src/field-mail.js'

const offline = mock.method(globalThis, 'fetch', () => assert.fail('Offline test only'))
after(() => assert.equal(offline.mock.callCount(), 0))

const pin = '0x' + 'ab'.repeat(32)
const anotherPin = '0x' + '01'.repeat(32)
const max = String(2n ** 256n - 1n)
const actions = Array.from({ length: 5 }, (_, i) => ({
  choice: i < 3 ? 'report' : 'pass',
  proof: {
    merkleTreeDepth: 5, merkleTreeRoot: '12', nullifier: String(i + 1),
    message: i % 2 ? '0' : max, scope: '42', points: Array(8).fill(i ? max : '3')
  }
}))
const header = { alg: 'RSA-OAEP-256', enc: 'A256GCM' }
const encoded = new TextEncoder()
let box, other, envelopes, batch

async function sendAll(key) {
  return Promise.all(actions.map(a => seal(key, pin, a)))
}

before(async () => {
  box = await createBox()
  other = await createBox()
  envelopes = await sendAll(box.key)
  batch = mix(envelopes)
})

function changed(input, change) {
  const copy = structuredClone(input)
  change(copy)
  return copy
}

async function closed(input, secret = box.secret, context = pin) {
  await assert.rejects(unseal(secret, context, input), error => {
    assert.equal(error.message, 'Cannot open sealed batch')
    assert.equal(error.cause, undefined)
    assert.deepEqual(Object.keys(error), [])
    return true
  })
}

test('Mailbox | fixed-size public modulus and non-extractable Web Crypto private key', async () => {
  assert.equal(validKey(box.key), true)
  assert.equal(box.key.length, 342)
  assert.equal(box.secret.algorithm.modulusLength, 2048)
  assert.equal(box.secret.algorithm.hash.name, 'SHA-256')
  assert.equal(box.secret.type, 'private')
  assert.equal(box.secret.extractable, false)
  await assert.rejects(crypto.subtle.exportKey('pkcs8', box.secret))
  const short = base64url.decode(box.key)
  short[0] &= 127
  const even = base64url.decode(box.key)
  even[255] &= 254
  for (const bad of [undefined, {}, box.key.slice(1), box.key + '=', ' '.repeat(342),
    base64url.encode(short), base64url.encode(even), box.key.slice(0, -1) + 'B']) {
    assert.equal(validKey(bad), false)
    await assert.rejects(seal(bad, pin, actions[0]), /^Error: Cannot seal action$/)
  }
})

test('Mailbox | a Node PKCS#8 import must match the supplied public key', async () => {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048, publicExponent: 65537 })
  const key = pair.publicKey.export({ format: 'jwk' }).n
  const der = pair.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64url')
  const secret = await importBox(key, der)
  assert.equal(secret.extractable, false)
  await assert.rejects(crypto.subtle.exportKey('pkcs8', secret))
  const opened = await unseal(secret, pin, mix(await sendAll(key)))
  assert.deepEqual(opened.sort((a, b) => Number(a.proof.nullifier) - Number(b.proof.nullifier)), actions)
  for (const [pub, value] of [[box.key, der], [key, der + '='], [key, 'bad'], [key, 'AA'.repeat(800)], ['', der]]) {
    await assert.rejects(importBox(pub, value), /^Error: Invalid mailbox key$/)
  }
})

test('Mailbox | both choices have identical sizes, with the pin inside the authenticated payload', async () => {
  for (const [i, envelope] of envelopes.entries()) {
    assert.deepEqual(Object.keys(envelope), ['format', 'body'])
    assert.equal(envelope.format, 'canary/sealed/1')
    assert.equal(envelope.body.length, 2142)
    assert.deepEqual(envelope.body.split('.').map(s => s.length), [51, 342, 16, 1707, 22])
    assert.equal(JSON.stringify(envelope).length, 2180)
    assert.equal(envelope.body.includes(pin), false)
    const result = await compactDecrypt(envelope.body, box.secret)
    assert.deepEqual(result.protectedHeader, header)
    assert.equal(result.plaintext.length, 1280)
    assert.deepEqual(JSON.parse(new TextDecoder().decode(result.plaintext)), { pin, action: actions[i] })
  }
  const again = await seal(box.key, pin, actions[0])
  assert.notEqual(again.body, envelopes[0].body)
})

test('Mailbox | the relay emits a permutation of five bare bodies and preserves its input', async () => {
  const prior = structuredClone(envelopes)
  const shuffled = mix(envelopes)
  assert.deepEqual(envelopes, prior)
  assert.deepEqual(Object.keys(shuffled), ['format', 'bodies'])
  assert.equal(shuffled.format, 'canary/mix/1')
  assert.equal(JSON.stringify(shuffled).length, 10761)
  const original = envelopes.map(e => e.body)
  assert.deepEqual([...shuffled.bodies].sort(), [...original].sort())
  const result = await unseal(box.secret, pin, shuffled)
  assert.deepEqual(result, shuffled.bodies.map(body => actions[original.indexOf(body)]))
})

test('Mailbox | a relay shuffle discards incomplete intervals before selecting each position', t => {
  // Only this synchronous shuffle sees deterministic draws. Encryption always uses Web Crypto.
  const draws = [255, 0, 0, 255, 0, 0]
  t.mock.method(crypto, 'getRandomValues', buffer => {
    assert.ok(draws.length)
    buffer[0] = draws.shift()
    return buffer
  })
  const shuffled = mix(envelopes)
  assert.deepEqual(draws, [])
  assert.deepEqual(shuffled.bodies, [1, 2, 3, 4, 0].map(i => envelopes[i].body))
})

test('Mailbox | rejects malformed choices, proof fields, hidden metadata and invalid pins before sealing', async () => {
  for (const edit of [
    a => { a.choice = 'other' },
    a => { a.identity = 'not allowed' },
    a => { a.proof.invitation = 'not allowed' },
    a => { a.proof.points.note = 'not allowed' },
    a => { Object.defineProperty(a, 'hidden', { value: 'not allowed' }) },
    a => { a[Symbol('hidden')] = 'not allowed' },
    a => { delete a.proof.scope },
    a => { a.proof.merkleTreeDepth = '5' },
    a => { a.proof.nullifier = '01' },
    a => { a.proof.scope = 42 },
    a => { a.proof.message = String(2n ** 256n) },
    a => { a.proof.points.pop() },
    a => { delete a.proof.points[3] },
    a => { a.proof.points[4] = '-1' }
  ]) {
    await assert.rejects(seal(box.key, pin, changed(actions[0], edit)), /^Error: Cannot seal action$/)
  }
  for (const bad of [null, pin.slice(2), pin.toUpperCase(), pin + '0']) {
    await assert.rejects(seal(box.key, bad, actions[0]), /^Error: Cannot seal action$/)
  }
})

test('Mailbox | relay rejects wrong counts, replays, mixed formats and noncanonical encodings', () => {
  for (const edit of [
    a => a.pop(),
    a => a.push(a[0]),
    a => { a[2] = a[1] },
    a => { a[1] = a[1].body },
    a => { a[2].format = 'canary/sealed/2' },
    a => { a[0].address = 'not allowed' },
    a => { a.invitation = 'not allowed' },
    a => { a[0].body = a[0].body.slice(1) },
    a => { a[0].body = a[0].body.slice(0, -1) + 'B' },
    a => { a[0].body = 'x' + a[0].body.slice(1) }
  ]) {
    assert.throws(() => mix(changed(envelopes, edit)), /^Error: Invalid sealed envelopes$/)
  }
})

test('Mailbox | wrong keys, contexts, extra fields and duplicate bodies fail the whole batch', async () => {
  await closed(batch, other.secret)
  await closed(batch, box.secret, anotherPin)
  for (const edit of [
    a => { a.format = 'canary/sealed/1' },
    a => { a.bodies.pop() },
    a => { a.bodies.push(a.bodies[0]) },
    a => { a.bodies[0] = a.bodies[4] },
    a => { a.bodies[0] = envelopes[0] },
    a => { a.bodies.tag = 'not allowed' },
    a => { a.sender = 'not allowed' }
  ]) await closed(changed(batch, edit))
  for (const item of [await seal(other.key, pin, actions[4]), await seal(box.key, anotherPin, actions[4]),
    await seal(box.key, pin, actions[0])]) {
    // The relay cannot identify a wrong recipient, wrong pin or separately
    // randomized replay. All three fail when the recipient opens the batch.
    await closed(mix([...envelopes.slice(0, 4), item]))
  }
})

test('Mailbox | one altered encrypted key, IV, ciphertext or authentication tag releases no actions', async () => {
  for (const part of [1, 2, 3, 4]) {
    const altered = changed(envelopes, items => {
      const parts = items[2].body.split('.')
      const bytes = base64url.decode(parts[part])
      bytes[0] ^= 1
      parts[part] = base64url.encode(bytes)
      items[2].body = parts.join('.')
    })
    await closed(mix(altered))
  }
})

test('Mailbox | a valid JWE produced outside seal cannot smuggle identity or padding metadata', async () => {
  const publicKey = await importJWK({ kty: 'RSA', n: box.key, e: 'AQAB' }, header.alg)
  for (const edit of [
    a => { a.identity = 'not allowed' },
    a => { a.action.invite = 'not allowed' },
    a => { a.action.proof.name = 'not allowed' },
    a => { a.action.choice = 'other' },
    a => { a.action.proof.nullifier = '00' },
    null
  ]) {
    const payload = changed({ pin, action: actions[0] }, edit ?? (() => {}))
    const text = JSON.stringify(payload).padEnd(1279, ' ') + (edit ? ' ' : '\t')
    const body = await new CompactEncrypt(encoded.encode(text)).setProtectedHeader(header).encrypt(publicKey)
    await closed(mix([{ format: 'canary/sealed/1', body }, ...envelopes.slice(1)]))
  }
})
