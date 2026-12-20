// SPDX-License-Identifier: GPL-3.0-only
// The integrating site supplies the expected context separately from the card.
// This build supports only MORE's known fork, one asset and the bench exercise.
import { getAddress } from 'ethers'
import { verifyLaunchProof } from './launch-proof.js'
import { verifyCard, snapshot } from './quorum.js'
import { pilot } from './bsc-example.js'
import { reference, isId } from './room-policy.js'
import { digest, exactFields, requireThat } from './policy.js'

export function contextFor(pin) {
  const {chainId,core,token,presetId}=reference
  return {chainId,core,token,presetId,pin}
}

export function canonicalContext(input) {
  const page=snapshot(input)
  exactFields(page,['chainId','core','token','presetId','pin'])
  const {chainId,core,token,presetId,pin}=page
  requireThat(chainId===97&&typeof presetId==='string'&&isId(pin),'Missing launch or roster pin')
  return {chainId,core:getAddress(core),token:getAddress(token),presetId,pin}
}

export async function verifyLaunchSignal(context,card,verify) {
  const page=canonicalContext(context)
  // Check the host page, receipt inclusion and the asset committed by the
  // deployed WATCH policy independently. No addresses are read from a card.
  const isolated=snapshot(card)
  const evidence=await verifyLaunchProof()
  const asset=pilot.board.meta.asset
  requireThat(asset.evidence===digest(reference)&&asset.transaction===reference.launch.tx&&
    evidence.height===reference.launch.blockNumber&&evidence.blockHash===reference.launch.blockHash&&
    ['core','token','presetId'].every(k=>page[k]===asset[k]&&page[k]===reference[k]&&
      page[k]===String(evidence[k]))&&asset.chainId===page.chainId,'Wrong OpenFour launch')
  const result=await verifyCard(isolated,page.pin,verify)
  requireThat(['hold','review'].includes(result.outcome)&&result.pin===page.pin,'Invalid signal')
  return {...result,block:evidence.height,receiptsRoot:evidence.root}
}

// Store only the result per context. An invalid input is never interpreted
// as an absence of reports. Opposing authenticated outcomes quarantine it.
export function signalReader(){
  const seen=new Map()
  return async (context,card)=>{
    const page=canonicalContext(context)
    const key=digest(page)
    const verified=await verifyLaunchSignal(page,card)
    const prior=seen.get(key)
    const state=prior&&prior!==verified.outcome?'conflict':verified.outcome
    seen.set(key,state)
    return Object.freeze({state,block:verified.block,receiptsRoot:verified.receiptsRoot})
  }
}
