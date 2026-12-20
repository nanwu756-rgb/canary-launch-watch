// SPDX-License-Identifier: GPL-3.0-only
// Public bench evidence and disposable in-memory credentials only.
import { after, before, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Identity } from '@semaphore-protocol/core'
import offer from '../docs/example/field-invite.json' with { type: 'json' }
import bench from '../docs/example/field-bench.json' with { type: 'json' }
import { loadArtifacts } from '../src/artifacts.js'
import { makeEvmVerifier } from '../scripts/evm.js'
import {
  enroll, makeRoster, checkRoster, decide, makeLog, acknowledge, finalize, DOMAIN
} from '../src/field.js'
import { issueCard, verifyCard, compareCards } from '../src/quorum.js'

const offline = mock.method(globalThis, 'fetch', () => assert.fail('Offline quorum tests only'))
const trusted = '0x1326e81128c58a195edf5ad20be861c78eea9528f9455756cb5059de4527f553'
const reports = [], passes = []
let three, four, five, hold, pin

// Generate each enrollment and choice once. Sign off each distinct log with
// fresh receipt proofs. Proving is deliberately sequential to bound memory.
before(async () => {
  three = { receipt: bench, card: await issueCard(bench) }
  const files = await loadArtifacts(name => readFile(new URL('../public/' + name, import.meta.url)))
  const ids = Array.from({ length: 5 }, () => new Identity())
  const joins = []
  for (const id of ids) joins.push(await enroll(id, offer, files))
  const roster = await makeRoster(offer, joins)
  const policy = await checkRoster(roster)
  pin = policy.pin
  for (const [i, id] of ids.entries()) {
    reports.push(await decide(id, policy, 'report', files))
    if (i < 3) passes.push(await decide(id, policy, 'pass', files))
  }
  async function issue(actions) {
    const log = await makeLog(roster, actions)
    const acks = []
    for (const [i, id] of ids.entries()) {
      acks.push(await acknowledge(id, policy, actions[i], log, files))
    }
    const receipt = await finalize(log, acks)
    return { receipt, card: await issueCard(receipt) }
  }
  four = await issue([passes[0], ...reports.slice(1)])
  five = await issue(reports)
  hold = await issue([...passes, ...reports.slice(3)])
})
after(async () => {
  await globalThis.curve_bn128?.terminate()
  assert.equal(offline.mock.callCount(), 0)
})

const edit = (input, change) => {
  const copy = structuredClone(input)
  change(copy)
  return copy
}
const ascending = (a, b) => BigInt(a.nullifier) < BigInt(b.nullifier) ? -1 : 1

test('Quorum | 3, 4 and 5 reports or 3 passes disclose only three matching proofs', async () => {
  for (const [sample, count, expectedPin] of [[three, 3, trusted], [four, 4, pin], [five, 5, pin], [hold, 2, pin]]) {
    const { receipt, card } = sample
    const rows = receipt.log.actions
    assert.equal(rows.filter(a => a.choice === 'report').length, count)
    assert.deepEqual(Object.keys(card).sort(), ['format', 'outcome', 'proofs', 'roster'])
    assert.equal(card.format, 'canary/quorum/1')
    assert.equal(card.outcome, count >= 3 ? 'review' : 'hold')
    assert.deepEqual(card.roster, receipt.log.roster)
    assert.equal(card.proofs.length, 3)
    assert.deepEqual(card.proofs, [...card.proofs].sort(ascending))
    const visible = new Set(card.proofs.map(p => p.nullifier))
    assert.equal(visible.size, 3)
    const encoded = JSON.stringify(card)
    for (const row of rows) {
      if (visible.has(row.proof.nullifier)) {
        assert.equal(row.choice, card.outcome === 'review' ? 'report' : 'pass')
        assert.ok(card.proofs.some(p => p.nullifier === row.proof.nullifier))
      } else assert.ok(!encoded.includes(row.proof.nullifier))
    }
    for (const ack of receipt.acks) assert.ok(!encoded.includes(ack.proof.nullifier))
    assert.ok(!/"(reports|passes|acks|head|choice|count|actions|pin|session|identity)":/.test(encoded))
    const result = await verifyCard(JSON.parse(encoded), expectedPin)
    const publicRoster = await checkRoster(receipt.log.roster)
    assert.deepEqual(result, { pin: expectedPin, session: publicRoster.session, outcome: card.outcome, domain: DOMAIN })
  }
})

test('Quorum | exports are stable across copies and cannot retain references into a receipt', async () => {
  for (const sample of [four, five]) {
    const original = structuredClone(sample.receipt)
    const exporting = issueCard(original)
    original.log.roster.offer.key = 'changed after start'
    original.log.actions[0].proof.points[0] = '0'
    const copy = await exporting
    assert.deepEqual(copy, sample.card)
    assert.deepEqual(await issueCard(JSON.parse(JSON.stringify(sample.receipt))), sample.card)
    const detached = await issueCard(sample.receipt)
    assert.notEqual(detached.roster.joins[0].proof.points, sample.receipt.log.roster.joins[0].proof.points)
    detached.roster.offer.grants[0].points[0] = '0'
    detached.proofs[0].points[0] = '0'
    assert.deepEqual(await issueCard(sample.receipt), sample.card)
  }
})

test('Quorum | issuing checks the full bench receipt, including omitted votes and acknowledgments', async () => {
  const minority = bench.log.actions.findIndex(a => a.choice === 'pass')
  for (const change of [
    r => { r.log.actions[minority].choice = 'report' },
    r => { r.acks.pop() },
    r => { r.acks[0] = r.acks[1] },
    r => { r.log.roster.offer.mode = 'witness' },
    r => { r.log.roster.joins[0].name = 'extra' },
    r => { r.log.actions[0].proof.points.note = 'extra' }
  ]) await assert.rejects(issueCard(edit(bench, change)))
})

test('Quorum | the card never supplies its own trust anchor', async () => {
  for (const absent of [undefined, null, '', '0x' + '0'.repeat(64)]) {
    await assert.rejects(verifyCard(three.card, absent), /external roster pin/)
  }
  await assert.rejects(verifyCard({ ...three.card, pin: trusted }, trusted), /Unexpected fields/)
  await assert.rejects(verifyCard(three.card, pin), /pin mismatch/)
  await assert.rejects(compareCards(three.card, five.card, trusted), /pin mismatch/)
  await assert.rejects(verifyCard({ ...five.card, roster: three.card.roster }, trusted), /Wrong group/)
})

test('Quorum | rejects metadata, invalid modes, missing proofs and additional disclosures', async () => {
  for (const change of [
    c => { c.head = 'extra' },
    c => { c.format = 'canary/quorum/2' },
    c => { c.outcome = 'discard' },
    c => { c.roster.offer.mode = 'witness' },
    c => { c.roster.joins[0].invite = 'extra' },
    c => { c.proofs[0].choice = 'report' },
    c => { c.proofs.pop() },
    c => { c.proofs.push(c.proofs[1]) },
    c => { c.proofs[0].points.sender = 'extra' },
    c => { delete c.proofs[0].points[0] },
    c => { Object.defineProperty(c.roster, 'identity', { value: 'extra' }) }
  ]) await assert.rejects(verifyCard(edit(three.card, change), trusted))
})

test('Quorum | duplicated, reordered or tampered proofs and reversed outcomes fail verification', async () => {
  const card = three.card
  await assert.rejects(verifyCard(edit(card, c => { c.proofs[1] = c.proofs[0] }), trusted), /Repeated or unordered/)
  await assert.rejects(verifyCard(edit(card, c => { c.proofs.reverse() }), trusted), /Repeated or unordered/)
  await assert.rejects(verifyCard(edit(card, c => { c.proofs[0].points = c.proofs[1].points }), trusted), /Proof failed/)
  await assert.rejects(verifyCard({ ...card, outcome: 'hold' }, trusted), /Wrong group, challenge or message/)
  await assert.rejects(verifyCard({ ...hold.card, outcome: 'review' }, pin), /Wrong group, challenge or message/)
  const mixed = [passes[0].proof, reports[1].proof, reports[2].proof].sort(ascending)
  await assert.rejects(verifyCard({ ...five.card, proofs: mixed }, pin), /Wrong group, challenge or message/)
})

test('Quorum | both opposing majorities verify and their conflicting credential is counted exactly once', async () => {
  // Only the first credential is common to these two valid three-vote sets.
  const review = { ...five.card, proofs: [reports[0].proof, reports[3].proof, reports[4].proof].sort(ascending) }
  assert.deepEqual(await compareCards(review, hold.card, pin), { conflict: true, overlap: 1 })
  assert.deepEqual(await compareCards(hold.card, review, pin), { conflict: true, overlap: 1 })
  const issued = await compareCards(five.card, hold.card, pin)
  assert.equal(issued.conflict, true)
  assert.ok(issued.overlap >= 1 && issued.overlap <= 3)
  assert.deepEqual(await compareCards(review, review, pin), { conflict: false, overlap: 3 })
  assert.equal((await compareCards(four.card, five.card, pin)).conflict, false)
  await assert.rejects(compareCards(review, { ...review, outcome: 'hold' }, pin), /Wrong group/)
})

test('Quorum | the optional Solidity verifier checks all ten roster proofs and all three decisions', async () => {
  const verify = mock.fn(await makeEvmVerifier())
  const result = await verifyCard(three.card, trusted, verify)
  assert.equal(result.outcome, 'review')
  assert.equal(verify.mock.callCount(), 13)
  const bad = edit(three.card, c => { c.proofs[0].points = c.proofs[1].points })
  await assert.rejects(verifyCard(bad, trusted, verify), /Proof failed/)
})
