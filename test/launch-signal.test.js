// SPDX-License-Identifier: GPL-3.0-only
// Replay the existing synthetic rounds. No proof generation or RPC calls.
import { after, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyProof } from '@semaphore-protocol/core/proof'
import { ZeroAddress, ZeroHash } from 'ethers'
import sample from '../docs/real-launch.json' with { type: 'json' }
import review from '../docs/example/signal-review.json' with { type: 'json' }
import hold from '../docs/example/signal-hold.json' with { type: 'json' }
import pair from '../docs/example/signal-conflict.json' with { type: 'json' }
import pins from '../docs/example/signal-pins.json' with { type: 'json' }
import { canonicalContext, contextFor, signalReader, verifyLaunchSignal } from '../src/launch-signal.js'
import { simulate } from '../src/signal-round.js'
import { compareCards } from '../src/quorum.js'
import { DOMAIN } from '../src/field.js'
import { launchCheckpoint } from '../src/launch-proof.js'

const offline = mock.method(globalThis, 'fetch', () => assert.fail('Signal verification must stay offline'))
after(async () => {
  await globalThis.curve_bn128?.terminate()
  assert.equal(offline.mock.callCount(), 0)
})

const page = contextFor(pins.review)
const upper = addr => '0x' + addr.slice(2).toUpperCase()
const lower = c => ({ ...c, token: c.token.toLowerCase(), core: c.core.toLowerCase() })
const snapshot = state => ({ state, block: sample.launch.blockNumber, receiptsRoot: launchCheckpoint.root })

test('Signal | the page supplies a separate roster pin and launch identity', async () => {
  assert.deepEqual(page, {
    chainId: 97, core: sample.core, token: sample.token, presetId: sample.presetId, pin: pins.review,
  })
  assert.equal(Object.hasOwn(review, 'pin'), false)
  for (const pin of [undefined, null, '', ZeroHash, '0x01', pins.hold]) {
    await assert.rejects(verifyLaunchSignal(contextFor(pin), review))
  }
  await assert.rejects(verifyLaunchSignal(page, { ...review, pin: pins.review }))
  await assert.rejects(verifyLaunchSignal(page, hold), /pin mismatch/i)
})

test('Signal | valid mixed, lower and upper address encodings agree, invalid checksums fail', async () => {
  assert.deepEqual(canonicalContext(lower(page)), page)
  const other = { ...page, token: upper(page.token), core: upper(page.core) }
  assert.deepEqual(canonicalContext(other), page)
  assert.equal((await verifyLaunchSignal(other, review)).outcome, 'review')
  for (const field of ['core', 'token']) {
    const wrongCase = page[field].replace(/[A-F]/, c => c.toLowerCase())
    assert.throws(() => canonicalContext({ ...page, [field]: wrongCase }))
  }
})

test('Signal | reject wrong contracts, unrelated preset, network, malformed or augmented page', async () => {
  const verify = mock.fn(verifyProof)
  for (const invalid of [
    null, [], {}, { ...page, extra: 'unused' }, { ...page, token: null },
    { ...page, token: ZeroAddress }, { ...page, token: sample.registry },
    { ...page, core: page.token }, { ...page, core: '0x123' },
    { ...page, presetId: '1778027615722' }, { ...page, presetId: Number(page.presetId) },
    { ...page, chainId: 56 }, { ...page, chainId: '97' },
  ]) await assert.rejects(verifyLaunchSignal(invalid, review, verify))
  assert.equal(verify.mock.callCount(), 0)
})

test('Signal | real review and hold each verify five sponsor, five join and three majority proofs', async () => {
  for (const [outcome, card] of [['review', review], ['hold', hold]]) {
    const verify = mock.fn(verifyProof)
    const result = await verifyLaunchSignal(contextFor(pins[outcome]), card, verify)
    const checked = verify.mock.calls.map(c => c.arguments[0])
    assert.deepEqual(checked, [...card.roster.offer.grants, ...card.roster.joins.map(j => j.proof), ...card.proofs])
    assert.equal(checked.length, 13)
    assert.deepEqual(result, {
      pin: pins[outcome], session: result.session, outcome, domain: DOMAIN,
      block: sample.launch.blockNumber, receiptsRoot: launchCheckpoint.root,
    })
    assert.match(result.session, /^0x[0-9a-f]{64}$/)
  }
})

test('Signal | both APIs freeze the input before the first await, even for a valid competing card', async () => {
  const read = signalReader()
  for (const api of [verifyLaunchSignal, read]) {
    const context = contextFor(pins.conflict)
    const card = structuredClone(pair[0])
    const pending = api(context, card)
    context.pin = pins.review
    card.proofs[0].points[0] = '0'
    Object.assign(card, structuredClone(pair[1]))
    const result = await pending
    assert.equal(api === read ? result.state : result.outcome, 'review')
  }
  assert.deepEqual(await read(contextFor(pins.conflict), pair[1]), snapshot('conflict'))

  const broken = structuredClone(review)
  broken.proofs[0].points = [...broken.proofs[1].points]
  const pending = verifyLaunchSignal(page, broken)
  broken.proofs[0].points = [...review.proofs[0].points]
  await assert.rejects(pending, /Proof failed/)
})

test('Signal | page and card reject hidden metadata without invoking getters', async () => {
  const get = mock.fn(() => page.pin)
  const hidden = Object.defineProperty({ ...page }, 'hidden', { value: 1 })
  const accessor = Object.defineProperty({ ...page }, 'pin', { enumerable: true, get })
  for (const context of [hidden, accessor, { ...page, [Symbol('extra')]: 'hidden' }]) {
    await assert.rejects(verifyLaunchSignal(context, review))
  }
  const card = structuredClone(review)
  Object.defineProperty(card.roster, 'extra', { enumerable: true, get })
  await assert.rejects(signalReader()(page, card))
  assert.equal(get.mock.callCount(), 0)
})

test('Signal | invalid cards do not become a hold, a review, or a conflict', async () => {
  const read = signalReader()
  for (const edit of [
    c => { c.outcome = 'hold' },
    c => { c.outcome = 'conflict' },
    c => { c.reports = 3 },
    c => { c.roster.joins[0].wallet = 'extra' },
    c => { c.proofs[0].points.extra = 'extra' },
    c => { c.proofs.pop() },
    c => { c.proofs[1] = c.proofs[0] },
    c => { c.proofs[0].points = c.proofs[1].points },
    c => { c.proofs[0] = hold.proofs[0] },
  ]) {
    const card = structuredClone(review)
    edit(card)
    await assert.rejects(read(page, card))
  }
  const result = await read(page, review)
  assert.deepEqual(result, snapshot('review'))
  assert(Object.isFrozen(result))
})

test('Signal | contrary cards share one credential, replay shares all three and different pins cannot be compared', async () => {
  assert.deepEqual(pair.map(c => c.outcome), ['review', 'hold'])
  assert.deepEqual(await compareCards(...pair, pins.conflict), { conflict: true, overlap: 1 })
  assert.deepEqual(await compareCards(hold, hold, pins.hold), { conflict: false, overlap: 3 })
  await assert.rejects(compareCards(review, hold, pins.review), /pin mismatch/i)
})

test('Signal | quarantine sticks in either order across address case changes and is isolated per pin and reader', async () => {
  const context = contextFor(pins.conflict)
  for (const [first, second] of [pair, [...pair].reverse()]) {
    const read = signalReader()
    assert.deepEqual(await read(context, first), snapshot(first.outcome))
    assert.deepEqual(await read(lower(context), first), snapshot(first.outcome))
    await assert.rejects(read(context, { ...first, outcome: second.outcome }))
    assert.deepEqual(await read(lower(context), second), snapshot('conflict'))
    await assert.rejects(read(context, hold), /pin mismatch/i)
    assert.deepEqual(await read(context, first), snapshot('conflict'))
    assert.deepEqual(await read(page, review), snapshot('review'))
    assert.deepEqual(await read(contextFor(pins.hold), hold), snapshot('hold'))
    assert.deepEqual(await read(context, second), snapshot('conflict'))
    assert.deepEqual(await signalReader()(context, first), snapshot(first.outcome))
  }
})

test('Signal round | invalid vote totals fail before generating any proof', async () => {
  const progress = mock.fn()
  for (const n of [-1, 6, 2.5, '3', NaN, Infinity, null, false, undefined]) {
    await assert.rejects(simulate(n, undefined, progress), /Choose 0 to 5/)
  }
  for (const n of [0, 1, 2, 4, 5]) {
    await assert.rejects(simulate(n, undefined, progress, true), /Conflict fixture requires a 3:2 vote/)
  }
  for (const invalid of [1, 'true', [], null]) {
    await assert.rejects(simulate(3, undefined, progress, invalid), /Conflict fixture requires a 3:2 vote/)
  }
  assert.equal(progress.mock.callCount(), 0)
})
