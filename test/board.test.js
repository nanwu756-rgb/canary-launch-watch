// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { verifyProof } from '@semaphore-protocol/core'
import { loadArtifacts } from '../src/artifacts.js'
import { issue, session } from '../src/session.js'
import { audit, check } from '../src/audit.js'
import { HOSTS, SIZE, THRESHOLD, binding, digest } from '../src/policy.js'

const [claim, reward, drop] = HOSTS
const jsonCopy = value => JSON.parse(JSON.stringify(value))
let demo, pin, beforeReview, afterReview, first, repeat, crossDomain

// The fixture uses exactly the same enrollment, seed and proof paths as the worker.
// Keep reference snapshots independent of the live session and of each other.
before(async () => {
  const artifacts = await loadArtifacts(name => readFile(new URL('../public/' + name, import.meta.url)))
  demo = session(artifacts)
  pin = demo.p.pin
  await demo.seed()
  beforeReview = jsonCopy(demo.board())
  first = await demo.submit(0, claim)
  afterReview = jsonCopy(demo.board())
  repeat = await demo.prove(0, claim)
  crossDomain = await demo.submit(0, reward)
})
after(() => globalThis.curve_bn128?.terminate())

test('Board | only three distinct credentials for the same domain trigger review', async () => {
  const initial = await audit(beforeReview, pin)
  assert.equal(THRESHOLD, 3)
  assert.equal(initial.verified, 3)
  assert.deepEqual(initial.counts, { [claim]: 2, [reward]: 1, [drop]: 0 })
  assert.deepEqual(initial.review, [])
  const reviewed = await audit(afterReview, pin)
  assert.equal(reviewed.pin, pin)
  assert.equal(reviewed.digest, digest(afterReview))
  assert.equal(reviewed.verified, 4)
  assert.deepEqual(reviewed.counts, { [claim]: 3, [reward]: 1, [drop]: 0 })
  assert.deepEqual(reviewed.review, [claim])
})

test('Board | a fresh proof for the same pass and domain is valid but cannot count twice', async () => {
  assert.equal(await verifyProof(repeat.proof), true)
  assert.notDeepEqual(first.proof.points, repeat.proof.points)
  assert.equal(repeat.proof.nullifier, first.proof.nullifier)
  for (const duplicate of [first, repeat]) {
    const board = jsonCopy(afterReview)
    board.records.push(duplicate)
    await assert.rejects(audit(board, pin), /Duplicate nullifier/)
  }
  const original = digest(demo.board())
  await assert.rejects(demo.submit(0, claim), /Duplicate nullifier/)
  assert.equal(digest(demo.board()), original)
})

test('Board | one pass can report two domains but a proof cannot be reassigned', async () => {
  assert.notEqual(first.proof.nullifier, crossDomain.proof.nullifier)
  assert.notEqual(first.proof.scope, crossDomain.proof.scope)
  assert.notEqual(first.proof.message, crossDomain.proof.message)
  const result = await audit(jsonCopy(demo.board()), pin)
  assert.deepEqual(result.counts, { [claim]: 3, [reward]: 2, [drop]: 0 })
  assert.deepEqual(result.review, [claim])

  const relabelled = { ...first, host: reward }
  await assert.rejects(check(demo.p, relabelled, new Set()), /Wrong domain or statement/)
  const rebound = { ...relabelled, proof: { ...first.proof, ...binding(demo.p, reward) } }
  await assert.rejects(check(demo.p, rebound, new Set()), /Invalid zero-knowledge proof/)
})

test('Board | two concurrent checks for the same pass count exactly once', async () => {
  const used = new Set()
  const checks = [first, repeat].map(record => check(demo.p, record, used))
  const results = await Promise.allSettled(checks)
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1)
  assert.match(results.find(r => r.status === 'rejected').reason.message, /Duplicate nullifier/)
  assert.deepEqual([...used], [first.proof.nullifier])
})

test('Board | swapped proof points or an unavailable verifier leave the pass unused', async () => {
  const used = new Set()
  const changed = jsonCopy(first)
  changed.proof.points = beforeReview.records[0].proof.points
  await assert.rejects(check(demo.p, changed, used), /Invalid zero-knowledge proof/)
  await assert.rejects(check(demo.p, first, used, async () => { throw Error('offline') }), /Invalid zero-knowledge proof/)
  assert.equal(used.size, 0)
  await check(demo.p, first, used)
  assert.equal(used.size, 1)
})

test('Board | unknown domains and ineligible passes cannot change the tally', async () => {
  const original = digest(demo.board())
  for (const index of [-1, SIZE, SIZE + 1]) {
    await assert.rejects(demo.submit(index, claim), /Not in the holder snapshot/)
  }
  await assert.rejects(demo.submit(0, claim + '/private'), /Unknown domain/)
  assert.equal(digest(demo.board()), original)
})

test('Board | repeated addresses and repeated commitments cannot inflate enrollment', () => {
  const rows = afterReview.members.map((commitment, i) => ({
    commitment, address: '0x' + (i + 1).toString(16).padStart(40, '0'), balance: 1n
  }))
  assert.equal(issue(rows).pin, pin)
  assert.throws(() => issue([...rows, rows[0]]), /Duplicate enrollment/)
  const replacingFirst = patch => [{ ...rows[0], ...patch }, ...rows.slice(1)]
  for (const address of ['invalid', '0x' + '0'.repeat(40)]) {
    assert.throws(() => issue(replacingFirst({ address })), /Invalid enrollment address/)
  }
  for (const balance of [undefined, '1', -1n]) {
    assert.throws(() => issue(replacingFirst({ balance })), /Invalid balance/)
  }
  assert.throws(() => issue(rows.map((r, i) => i === 1 ? { ...r, commitment: rows[0].commitment } : r)), /roster/)
  assert.throws(() => issue(rows.map((r, i) => i === 1 ? { ...r, balance: 0n } : r)), /roster/)
})

test('Board | a reviewer must pin the roster, launch, proof root and circuit depth', async () => {
  const other = session()
  assert.notEqual(other.p.pin, pin)
  await assert.rejects(audit(afterReview, other.p.pin), /Roster pin mismatch/)
  await assert.rejects(audit({ ...afterReview, members: other.p.members }, pin), /Roster pin mismatch/)
  await assert.rejects(audit({ ...afterReview, members: other.p.members }, other.p.pin), /Wrong membership root/)
  const event = { ...afterReview.event, blockNumber: afterReview.event.blockNumber + 1 }
  await assert.rejects(audit({ ...afterReview, event }, pin), /Unknown launch fixture/)
  for (const patch of [{ merkleTreeRoot: other.p.root }, { merkleTreeDepth: 6 }]) {
    const board = jsonCopy(afterReview)
    Object.assign(board.records[0].proof, patch)
    await assert.rejects(audit(board, pin), /Wrong membership root or depth/)
  }
})

test('Board | malformed public files fail before the proof verifier runs', async () => {
  let calls = 0
  const countCalls = async () => { calls++; return true }
  const cases = [
    b => { b.format = 'unknown' },
    b => { b.owner = 'extra' },
    b => { b.event.synthetic = false },
    b => { b.records = null },
    b => { b.records = Array(SIZE * HOSTS.length + 1).fill(b.records[0]) },
    b => { b.members.reverse() },
    b => { b.members[0] = '0' },
    b => { b.records[0].wallet = 'unexpected' },
    b => { b.records[0].host = 'other.example' },
    b => { b.records[0].proof.secret = 'unexpected' },
    b => { b.records[0].proof.message = '1' },
    b => { b.records[0].proof.scope = '2' },
    b => { b.records[0].proof.nullifier = '0' + b.records[0].proof.nullifier },
    b => { b.records[0].proof.points.pop() },
    b => { b.records[0].proof.points[0] = 1 },
    b => { b.records[0].proof.points[0] = '9'.repeat(78) },
    b => { b.records[0].proof = null }
  ]
  for (const change of cases) {
    const board = jsonCopy(afterReview)
    change(board)
    await assert.rejects(audit(jsonCopy(board), pin, countCalls), Error, String(change))
  }
  assert.equal(calls, 0)
})

test('Board | a trusted digest is required to detect omitted or reordered valid records', async () => {
  const original = digest(afterReview)
  for (const records of [afterReview.records.slice(0, -1), [...afterReview.records].reverse()]) {
    const modified = await audit({ ...afterReview, records }, pin)
    assert.equal(modified.pin, pin)
    assert.notEqual(modified.digest, original)
  }
})

test('Board | exported record schema excludes holder credentials, paths and balances', () => {
  const board = jsonCopy(demo.board())
  assert.deepEqual(Object.keys(board).sort(), ['event', 'format', 'members', 'records'])
  assert.equal(board.members.length, 32)
  assert.equal(board.event.synthetic, true)
  for (const record of board.records) {
    assert.deepEqual(Object.keys(record).sort(), ['host', 'proof'])
    assert.deepEqual(Object.keys(record.proof).sort(),
      ['merkleTreeDepth', 'merkleTreeRoot', 'message', 'nullifier', 'points', 'scope'])
  }
})

test('Board | editing a public export cannot mutate the original session', () => {
  const board = demo.board()
  const source = digest(board)
  board.members.reverse()
  board.event.topics.pop()
  board.records[0].proof.points.pop()
  assert.equal(digest(demo.board()), source)
})

test('Board | local proving files must match their pinned checksums', async () => {
  await assert.rejects(loadArtifacts(async () => new Uint8Array([1, 2, 3])), /integrity check failed/)
})
