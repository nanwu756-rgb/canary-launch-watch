import { sampleRoot, checkCheckpoint } from '../src/state-proof.js'
import sample from '../docs/state-proof.json' with { type: 'json' }
import { launch } from '../src/room-policy.js'
import { requireThat } from '../src/policy.js'

export async function checkEvidence() {
  requireThat(sample.token.toLowerCase()===launch.token.toLowerCase() &&
    sample.chainId===launch.chainId && sampleRoot===launch.stateRoot,'Reference mismatch')
  return checkCheckpoint(sample)
}
