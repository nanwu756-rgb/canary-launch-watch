import { keccak256, toUtf8Bytes } from 'ethers'
import { Group } from '@semaphore-protocol/core/group'
import { makeLaunchLog, decodeLaunch } from './launch.js'

export const HOSTS = Object.freeze(['claim-moonfin.example', 'fin-rewards.example', 'moonfin-drop.example'])
export const THRESHOLD = 3
export const DEPTH = 5
export const SIZE = 2 ** DEPTH
export const FORMAT = 'canary/openfour-simulation/v1'
export const ROUND = 1
export const STATEMENT = 'I received this link as a Moonfin claim offer.'
const SCALAR = 21888242871839275222246405745257275088548364400416034343698204186575808495617n
export const digest = value => keccak256(toUtf8Bytes(JSON.stringify(value)))

export function requireThat(condition, reason) {
  if (!condition) throw new Error(reason)
}

export function exactFields(value, fields) {
  requireThat(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every(f => Object.hasOwn(value, f)), 'Unexpected fields')
}

export function validField(s) {
  return typeof s === 'string' && /^[1-9]\d{0,76}$/.test(s) && BigInt(s) < SCALAR
}

// No claim of block authenticity. This verifier accepts exactly the compiled demo fixture.
export function policy(members, event = makeLaunchLog()) {
  const launch = decodeLaunch(event)
  requireThat(digest(event) === digest(makeLaunchLog()), 'Unknown launch fixture')
  requireThat(Array.isArray(members) && members.length === SIZE &&
    members.every((m, i) => validField(m) && (!i || members[i-1] < m)), 'Invalid or unordered roster')
  const group = new Group(members)
  const root = String(group.root)
  const pin = digest([FORMAT, launch.chainId, launch.core, launch.token, String(launch.presetId),
    launch.blockHash, digest(event), root, ROUND, HOSTS, STATEMENT, THRESHOLD, DEPTH])
  return { launch, event, members, group, root, pin }
}

export function binding(policy, host) {
  requireThat(HOSTS.includes(host), 'Unknown domain')
  const scope = BigInt(digest(['canary/scope', policy.pin, host])).toString()
  const message = BigInt(digest(['canary/message', host, policy.statement ?? STATEMENT])).toString()
  return { scope, message }
}
