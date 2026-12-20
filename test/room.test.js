// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Group, Identity, generateProof, verifyProof } from '@semaphore-protocol/core'
import { store } from '../server/store.js'
import { loadArtifacts } from '../src/artifacts.js'
import { DEPTH, HOSTS, binding, digest } from '../src/policy.js'
import { joinInputs } from '../src/join.js'
import { CHAIN, LOCAL, auditRoom, checkReceipt, head, roomPolicy } from '../src/room-policy.js'

after(() => globalThis.curve_bn128?.terminate())

async function oneWinner(attempts, expectedError) {
  const results = await Promise.allSettled(attempts)
  const ok = results.filter(result => result.status === 'fulfilled')
  assert.equal(ok.length, 1)
  assert.match(results.find(r => r.status === 'rejected').reason.message, expectedError)
  return ok[0].value
}

test('Rooms | wallet enrollment and challenges are disabled by default', async t => {
  const db = store()
  t.after(() => db.close())
  for (const seats of [2, 9, 3.5, '3']) assert.throws(() => db.create(seats), /3 to 8/)
  assert.throws(() => db.create(3, CHAIN), /Wallet enrollment disabled/)
  assert.throws(() => db.create(3, 'unsupported'), /Wallet enrollment disabled/)
  const { id, invites } = db.create(3)
  assert.equal((await db.view(id)).mode, LOCAL)
  assert.throws(() => db.ticket(id, {}), /Wallet enrollment disabled/)
  await assert.rejects(db.view(invites[0]), /Room not found/)
  await assert.rejects(db.enroll(id, { invite: invites[0], member: '1', proof: {}, signature: '', nonce: '' }), /Unexpected fields/)
  assert.equal((await db.view(id)).enrolled, 0)
})

test('Rooms | isolated clients share a persistent SQLite log with real Semaphore proofs', async t => {
  const dir = await mkdtemp(new URL('../.room-test-', import.meta.url))
  const filename = join(dir, 'room.sqlite')
  const clients = []
  function restart() {
    for (const db of clients.splice(0)) db.close()
    clients.push(store(filename), store(filename))
  }
  t.after(async () => {
    for (const db of clients) db.close()
    await rm(dir, { recursive: true, force: true })
  })
  restart()
  const artifacts = await loadArtifacts(name => readFile(new URL('../public/' + name, import.meta.url)))
  const people = [new Identity(), new Identity(), new Identity()]
  const { id, invites } = clients[0].create(3)
  const other = clients[1].create(3)
  const [host, alternate] = HOSTS
  async function joinRequest(roomId, invite, person) {
    const member = String(person.commitment)
    const { message, scope } = joinInputs(roomId, digest(invite), member)
    const proof = await generateProof(person, new Group([person.commitment]), message, scope, DEPTH, artifacts)
    return { invite, member, proof }
  }
  async function report(person, policy, domain = host) {
    const { message, scope } = binding(policy, domain)
    const proof = await generateProof(person, policy.group, BigInt(message), BigInt(scope), DEPTH, artifacts)
    return { host: domain, proof }
  }
  const first = await joinRequest(id, invites[0], people[0])

  await t.test('possession is bound to a specific commitment, room and unused invitation', async () => {
    const db = clients[0]
    await assert.rejects(db.report(id, {}), /Enrollment is still open/)
    await assert.rejects(db.enroll(other.id, first), /Invitation invalid or used/)
    await assert.rejects(db.enroll(other.id, { ...first, invite: other.invites[0] }), /Invalid possession proof/)
    await assert.rejects(db.enroll(id, { ...first, invite: invites[1] }), /Invalid possession proof/)
    await assert.rejects(db.enroll(id, { ...first, member: String(people[1].commitment) }), /Invalid possession proof/)
    const forged = structuredClone(first)
    forged.proof.nullifier = String(BigInt(first.proof.nullifier) + 1n)
    await assert.rejects(db.enroll(id, forged), /Invalid possession proof/)
    assert.equal((await db.view(id)).enrolled, 0)
    const winner = await oneWinner(clients.map(c => c.enroll(id, first)), /Invitation invalid or used/)
    assert.equal(winner.enrolled, 1)
    assert.equal(winner.board, null)
    restart()
    await assert.rejects(clients[0].enroll(id, first), /Invitation invalid or used/)
  })

  await t.test('a duplicate commitment rolls back invitation consumption, then three people freeze the roster', async () => {
    const duplicate = await joinRequest(id, invites[1], people[0])
    await assert.rejects(clients[1].enroll(id, duplicate), /Duplicate enrollment/)
    const second = await clients[1].enroll(id, await joinRequest(id, invites[1], people[1]))
    assert.equal(second.enrolled, 2)
    assert.equal(second.board, null)
    const third = await clients[0].enroll(id, await joinRequest(id, invites[2], people[2]))
    assert.equal(third.enrolled, 3)
    assert.deepEqual(third.board.meta.members, people.map(person => String(person.commitment)).sort())
    assert.deepEqual(third.board.meta.ledger.balances, [1, 1, 1])
    assert.deepEqual(third, await clients[1].view(id))
    for (const invite of invites) assert.ok(!JSON.stringify(third).includes(invite))
  })

  const empty = (await clients[0].view(id)).board
  const p = roomPolicy(empty.meta)
  const records = []
  for (const person of people) records.push(await report(person, p))
  const [a, b, c] = records

  await t.test('copied points, swapped domains and proofs from a different group are refused', async () => {
    const db = clients[0]
    const outsider = new Identity()
    const external = await report(outsider, { ...p, group: new Group([outsider.commitment]) })
    assert.equal(await verifyProof(external.proof), true)
    await assert.rejects(db.report(id, external), /Wrong membership root/)
    await assert.rejects(db.report(id, { ...a, host: alternate }), /Wrong domain or statement/)
    await assert.rejects(db.report(id, { ...a, proof: { ...a.proof, points: b.proof.points } }), /Invalid zero-knowledge proof/)
    await assert.rejects(db.report(id, { ...a, invite: invites[0] }), /Unexpected fields/)
    assert.deepEqual((await db.view(id)).board, empty)
  })

  let receipt, board
  await t.test('two connections race fresh proofs from one pass, only one counts', async () => {
    const again = await report(people[0], p)
    assert.notDeepEqual(a.proof.points, again.proof.points)
    assert.equal(a.proof.nullifier, again.proof.nullifier)
    const firstReceipt = await oneWinner([clients[0].report(id, a), clients[1].report(id, again)], /Duplicate nullifier/)
    assert.equal(firstReceipt.size, 1)
    const more = await Promise.all([clients[0].report(id, b), clients[1].report(id, c)])
    assert.deepEqual(more.map(r => r.size).sort(), [2, 3])
    receipt = more.find(r => r.size === 3)
    board = (await clients[0].view(id)).board
    for (const r of [firstReceipt, ...more]) checkReceipt(board, r)
    const result = await auditRoom(board, receipt)
    assert.equal(result.verified, 3)
    assert.equal(result.counts[host], 3)
    assert.deepEqual(result.review, [host])
    assert.deepEqual(result.anchor, receipt)
    for (const { proof } of board.records) {
      assert.ok(!board.meta.members.includes(proof.merkleTreeRoot))
      assert.equal(proof.merkleTreeRoot, p.root)
    }
  })

  await t.test('restart preserves reports and duplicate protection, a different domain remains independent', async () => {
    restart()
    assert.deepEqual((await clients[1].view(id)).board, board)
    await assert.rejects(clients[0].report(id, a), /Duplicate nullifier/)
    const secondDomain = await report(people[0], p, alternate)
    assert.notEqual(secondDomain.proof.nullifier, a.proof.nullifier)
    await clients[1].report(id, secondDomain)
    const extended = (await clients[0].view(id)).board
    const result = await auditRoom(extended, receipt)
    assert.equal(result.counts[alternate], 1)
    assert.equal(result.verified, 4)
    assert.deepEqual(result.review, [host])
  })

  await t.test('a saved receipt detects omission and reordering even when the candidate log head is recomputed', async () => {
    for (const records of [board.records.slice(0, -1), [...board.records].reverse()]) {
      const changed = { ...board, records, head: head(board.pin, records) }
      await assert.rejects(auditRoom(changed, receipt), /History conflict/)
    }
    const tampered = structuredClone(board)
    tampered.records[0].host = alternate
    await assert.rejects(auditRoom(tampered, receipt), /Log head mismatch/)
    const replay = [...board.records, board.records[0]]
    await assert.rejects(auditRoom({ ...board, records: replay, head: head(board.pin, replay) }, receipt), /Duplicate nullifier/)
    const changed = structuredClone(board)
    changed.meta.ledger.balances[0] = 0
    await assert.rejects(auditRoom(changed, receipt), /Invalid local pass allocation/)
  })

  await t.test('same roster and Merkle root in another room cannot reuse reports or receipts', async () => {
    const db = clients[1]
    for (const [i, person] of people.entries()) await db.enroll(other.id, await joinRequest(other.id, other.invites[i], person))
    const separate = (await db.view(other.id)).board
    const q = roomPolicy(separate.meta)
    assert.equal(q.root, p.root)
    assert.notEqual(q.pin, p.pin)
    await assert.rejects(db.report(other.id, a), /Wrong domain or statement/)
    await assert.rejects(auditRoom({ ...board, meta: separate.meta }, receipt), /Room pin mismatch/)
    const independent = await report(people[0], q)
    assert.notEqual(independent.proof.nullifier, a.proof.nullifier)
    await db.report(other.id, independent)
    assert.equal((await db.view(other.id)).board.records.length, 1)
    assert.equal((await db.view(id)).board.records.length, 4)
  })
})
