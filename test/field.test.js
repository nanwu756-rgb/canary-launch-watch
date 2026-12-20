// SPDX-License-Identifier: GPL-3.0-only
// Real Semaphore proofs, five transient identities and one public bench offer.
// The identities and all newly generated proofs live only in this test process.
import { after, before, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Identity, verifyProof } from '@semaphore-protocol/core'
import offer from '../docs/example/field-invite.json' with { type: 'json' }
import { pilot } from '../src/bsc-example.js'
import { loadArtifacts } from '../src/artifacts.js'
import { createBox } from '../src/field-mail.js'
import {
  DOMAIN, SIZE, sessionId, badge, verifyOffer, enroll, checkJoin, makeRoster, checkRoster,
  myRoster, decide, makeLog, checkLog, acknowledge, finalize, verifyField
} from '../src/field.js'

const offline = mock.method(globalThis, 'fetch', () => assert.fail('Offline bench only'))
const ids = [], joins = [], actions = [], acks = []
const priorMembers = pilot.board.meta.members
const anotherRound = '0x' + '01'.repeat(32)
let files, roster, policy, log, bundle, alternate, below, freshReport

// Share one setup and serialize all proving work to limit peak memory.
before(async () => {
  assert.equal(offer.mode, 'bench')
  assert.equal(await verifyOffer(offer), sessionId(offer))
  files = await loadArtifacts(name => readFile(new URL('../public/' + name, import.meta.url)))
  for (let i = 0; i < SIZE; i++) {
    const id = new Identity()
    ids.push(id)
    joins.push(await enroll(id, offer, files))
  }
  roster = await makeRoster(offer, joins)
  policy = await myRoster(roster, offer, ids[0])
  for (const [i, id] of ids.entries()) {
    actions.push(await decide(id, policy, i < 3 ? 'report' : 'pass', files))
  }
  log = await makeLog(roster, actions)
  for (const [i, id] of ids.entries()) {
    acks.push(await acknowledge(id, policy, actions[i], log, files))
  }
  bundle = await finalize(log, acks)
  // Two additional real proofs by the same credential under the same scope.
  alternate = await decide(ids[2], policy, 'pass', files)
  freshReport = await decide(ids[2], policy, 'report', files)
  below = await makeLog(roster, actions.with(2, alternate))
})
after(async () => {
  await globalThis.curve_bn128?.terminate()
  assert.equal(offline.mock.callCount(), 0)
})

function changed(value, edit) {
  const copy = structuredClone(value)
  edit(copy)
  return copy
}

test('Field | five fresh joins, three reports, two passes and five acknowledgments verify end to end', async () => {
  const result = await verifyField(JSON.parse(JSON.stringify(bundle)))
  assert.equal(result.mode, 'bench')
  assert.equal(result.session, sessionId(offer))
  assert.equal(result.pin, policy.pin)
  assert.equal(result.head, (await checkLog(log)).head)
  assert.equal(result.domain, DOMAIN)
  assert.equal(result.sponsorProofs, 5)
  assert.equal(result.newCredentials, 5)
  assert.equal(result.reports, 3)
  assert.equal(result.passes, 2)
  assert.equal(result.review, true)
  assert.equal(result.confirmations, 5)
  assert.equal(new Set(policy.members).size, 5)
  assert.ok(policy.members.every(member => !priorMembers.includes(member)))
  assert.equal(new Set(joins.map(j => badge(offer, j.member))).size, 5)
  assert.equal(new Set([...actions, ...acks].map(a => a.proof.nullifier)).size, 10)
  assert.equal(new Set(actions.map(a => a.proof.scope)).size, 1)
  assert.equal(new Set(acks.map(a => a.proof.scope)).size, 1)
  assert.notEqual(actions[0].proof.scope, acks[0].proof.scope)
})

test('Field | sponsor proofs bind the public key, mode and round', async () => {
  const { key } = await createBox()
  for (const update of [{ key }, { mode: 'witness' }, { round: anotherRound }]) {
    const other = { ...offer, ...update }
    assert.notEqual(sessionId(other), sessionId(offer))
    await assert.rejects(verifyOffer(other), /Wrong group, challenge or message/)
    await assert.rejects(checkJoin(other, joins[0]), /Wrong group, challenge or message/)
  }
  await assert.rejects(verifyOffer({ ...offer, key: 'invalid' }), /Unexpected field session/)
  await assert.rejects(verifyOffer({ ...offer, mode: 'production' }), /Unexpected field session/)
})

test('Field | an invitation needs five distinct, ordered, valid sponsor proofs', async () => {
  await assert.rejects(verifyOffer({ ...offer, grants: offer.grants.slice(1) }), /exactly five/)
  for (const grants of [offer.grants.with(1, offer.grants[0]), [...offer.grants].reverse()]) {
    await assert.rejects(verifyOffer({ ...offer, grants }), /Repeated or unordered/)
  }
  const altered = changed(offer, o => { o.grants[0].points = o.grants[1].points })
  await assert.rejects(verifyOffer(altered), /Proof failed/)
})

test('Field | prior WATCH members, swapped joins and unexpected identity fields are rejected', async () => {
  assert.equal(await checkJoin(offer, joins[0]), badge(offer, joins[0].member))
  for (const member of priorMembers) {
    await assert.rejects(checkJoin(offer, { ...joins[0], member }), /Fresh pass required/)
  }
  await assert.rejects(checkJoin(offer, { ...joins[0], proof: joins[1].proof }), /Wrong group/)
  await assert.rejects(checkJoin(offer, { ...joins[0], identity: 'extra' }), /Unexpected fields/)
})

test('Field | a missing, duplicate, replaced or reordered commitment cannot change the roster', async () => {
  await assert.rejects(makeRoster(offer, joins.slice(1)), /exactly five/)
  await assert.rejects(makeRoster(offer, joins.with(3, joins[0])), /Duplicate or unordered enrollment/)
  await assert.rejects(checkRoster({ ...roster, joins: [...roster.joins].reverse() }), /Duplicate or unordered enrollment/)
  const replacement = changed(roster, r => { r.joins[0].member = '1' })
  await assert.rejects(checkRoster(replacement), /Wrong group/)
  await assert.rejects(myRoster(roster, { ...offer, round: anotherRound }, ids[0]), /missing from the session/)
  await assert.rejects(myRoster(roster, offer, { commitment: BigInt(priorMembers[0]) }), /missing from the session/)
})

test('Field | changing a choice, rebinding its message or inserting an enrollment proof fails', async () => {
  const relabeled = { ...actions[2], choice: 'pass' }
  await assert.rejects(makeLog(roster, actions.with(2, relabeled)), /Wrong group, challenge or message/)
  const rebound = changed(relabeled, a => { a.proof.message = alternate.proof.message })
  await assert.rejects(makeLog(roster, actions.with(2, rebound)), /Proof failed/)
  const wrongStep = { choice: 'report', proof: joins[2].proof }
  await assert.rejects(makeLog(roster, actions.with(2, wrongStep)), /Wrong group/)
  await assert.rejects(decide(ids[0], policy, 'abstain', files), /Unexpected choice/)
})

test('Field | replay, a second valid proof and a switch from report to pass spend one nullifier', async () => {
  assert.notDeepEqual(freshReport.proof.points, actions[2].proof.points)
  assert.notEqual(alternate.proof.message, actions[2].proof.message)
  for (const repeated of [actions[2], freshReport, alternate]) {
    assert.equal(await verifyProof(repeated.proof), true)
    assert.equal(repeated.proof.nullifier, actions[2].proof.nullifier)
    await assert.rejects(makeLog(roster, actions.with(4, repeated)), /Repeated or unordered/)
  }
  await assert.rejects(makeLog(roster, actions.slice(1)), /exactly five/)
  await assert.rejects(checkLog({ ...log, actions: [...log.actions].reverse() }), /Repeated or unordered/)
})

test('Field | the same five credentials can produce a valid log below threshold', async () => {
  const result = await checkLog(below)
  assert.equal(result.pin, policy.pin)
  assert.equal(result.reports, 2)
  assert.equal(result.review, false)
  assert.equal(below.actions.filter(a => a.choice === 'pass').length, 3)
  assert.notEqual(result.head, (await checkLog(log)).head)
})

test('Field | a participant checks the roster pin, choice and exact proof before acknowledgment', async () => {
  await assert.rejects(acknowledge(ids[2], policy, actions[2], below, files), /Personal inclusion failed/)
  await assert.rejects(acknowledge(ids[2], policy, freshReport, log, files), /Personal inclusion failed/)
  await assert.rejects(acknowledge(ids[2], { ...policy, pin: anotherRound }, actions[2], log, files),
    /Personal inclusion failed/)
})

test('Field | acknowledgments bind to the exact log including freshly randomized equivalent proofs', async () => {
  await assert.rejects(verifyField({ ...bundle, log: below }), /Wrong group, challenge or message/)
  const equivalent = await makeLog(roster, actions.with(2, freshReport))
  const result = await checkLog(equivalent)
  assert.equal(result.reports, 3)
  assert.equal(result.review, true)
  assert.notEqual(result.head, (await checkLog(log)).head)
  await assert.rejects(finalize(equivalent, acks), /Wrong group, challenge or message/)
})

test('Field | missing, replayed, substituted or annotated acknowledgments cannot finalize a result', async () => {
  await assert.rejects(finalize(log, acks.slice(1)), /exactly five/)
  await assert.rejects(finalize(log, acks.with(4, acks[0])), /Repeated or unordered/)
  await assert.rejects(finalize(log, acks.with(4, { proof: actions[4].proof })), /Wrong group/)
  const annotated = changed(bundle, b => { b.acks[0].invite = 'extra' })
  await assert.rejects(verifyField(annotated), /Unexpected fields/)
  await assert.rejects(verifyField({ ...bundle, format: 'canary/field-receipt/2' }), /Unknown receipt/)
})
