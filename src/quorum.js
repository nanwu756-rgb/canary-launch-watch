// SPDX-License-Identifier: GPL-3.0-only
// An independently pinned majority certificate for the five-seat bench.
// The verifier learns three same-choice nullifiers. It cannot infer the other
// two choices, check completeness or verify acknowledgments from this card.
import { verifyProof } from '@semaphore-protocol/core/proof'
import { checkRoster, DOMAIN, signal, validate, verifyField } from './field.js'
import { digest, exactFields, requireThat, THRESHOLD } from './policy.js'
import { isId } from './room-policy.js'

const FORMAT = 'canary/quorum/1'

// Take an isolated snapshot before the first asynchronous check. Field's
// validators check the schema. Reject metadata that plain JSON would silently
// discard, including custom array properties, accessors and sparse points.
export function snapshot(value, depth = 0) {
  if (typeof value === 'string' || Number.isSafeInteger(value)) return value
  const array = Array.isArray(value)
  requireThat(value && typeof value === 'object' && depth < 8 &&
    (array || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null),
    'Expected plain quorum data')
  const keys = Object.keys(value)
  requireThat(keys.length <= 8 && Reflect.ownKeys(value).length === keys.length + Number(array) &&
    (!array || (keys.length === value.length && keys.every((key, i) => key === String(i)))),
    'Unexpected quorum metadata')
  const entries = keys.map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    requireThat(descriptor && Object.hasOwn(descriptor, 'value'), 'Unexpected quorum metadata')
    return [key, snapshot(descriptor.value, depth + 1)]
  })
  return array ? entries.map(([, item]) => item) : Object.fromEntries(entries)
}

// A fresh random subset on every export could disclose the other votes.
// Use the verified log head as a private, deterministic sampling seed.
// Partial Fisher-Yates with rejection sampling avoids modulo bias. A different
// finalized log can yield a different subset. No seed or rank leaves this file.
function select(proofs, head) {
  const range = 1n << 256n
  for (let i = 0; i < THRESHOLD; i++) {
    const remaining = BigInt(proofs.length - i)
    let draw, counter = 0
    do {
      draw = BigInt(digest([FORMAT, 'sample', head, i, counter++]))
    } while (draw >= range - range % remaining)
    const j = i + Number(draw % remaining)
    const chosen = proofs[j]
    proofs[j] = proofs[i]
    proofs[i] = chosen
  }
  return proofs.slice(0, THRESHOLD).sort((a, b) => BigInt(a.nullifier) < BigInt(b.nullifier) ? -1 : 1)
}

export async function issueCard(receipt) {
  const copy = snapshot(receipt)
  const result = await verifyField(copy)
  requireThat(result.mode === 'bench', 'Only a bench receipt can issue a quorum card')
  const choice = result.review ? 'report' : 'pass'
  const matching = copy.log.actions.filter(a => a.choice === choice).map(a => a.proof)
  requireThat(matching.length >= THRESHOLD, 'Missing majority')
  return {
    format: FORMAT,
    roster: copy.log.roster,
    outcome: result.review ? 'review' : 'hold',
    proofs: select(matching, result.head)
  }
}

async function checkCard(card, expectedPin, verify) {
  requireThat(isId(expectedPin) && BigInt(expectedPin) > 0n, 'Supply a trusted external roster pin')
  exactFields(card, ['format', 'roster', 'outcome', 'proofs'])
  const { format, roster, outcome, proofs } = card
  requireThat(format === FORMAT && roster?.offer?.mode === 'bench', 'Expected a bench quorum card')
  requireThat(outcome === 'review' || outcome === 'hold', 'Invalid quorum outcome')
  requireThat(Array.isArray(proofs) && proofs.length === THRESHOLD, 'Expected exactly three proofs')
  const { pin, session, group } = await checkRoster(roster, verify)
  requireThat(pin === expectedPin, 'Quorum roster pin mismatch')
  const binding = signal(pin, outcome === 'review' ? 'report' : 'pass')
  let previous = 0n
  for (const proof of proofs) {
    await validate(proof, group, binding, verify)
    const nullifier = BigInt(proof.nullifier)
    requireThat(nullifier > previous, 'Repeated or unordered quorum nullifier')
    previous = nullifier
  }
  return { pin, session, outcome, domain: DOMAIN }
}

export async function verifyCard(card, expectedPin, verify = verifyProof) {
  return checkCard(snapshot(card), expectedPin, verify)
}

export async function compareCards(a, b, expectedPin) {
  const left = snapshot(a)
  const right = snapshot(b)
  const first = await checkCard(left, expectedPin, verifyProof)
  const second = await checkCard(right, expectedPin, verifyProof)
  const seen = new Set(left.proofs.map(p => p.nullifier))
  const overlap = right.proofs.filter(p => seen.has(p.nullifier)).length
  const conflict = first.outcome !== second.outcome
  // Two sets of three drawn from the same five must intersect. Membership in
  // both opposing majorities signals conflicting choices by a credential.
  requireThat(!conflict || overlap >= 1, 'Inconsistent opposing majorities')
  return { conflict, overlap }
}
