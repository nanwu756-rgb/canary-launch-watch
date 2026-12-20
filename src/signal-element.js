// SPDX-License-Identifier: GPL-3.0-only
// Drop-in token-page renderer. It has no service, storage or wallet dependency.
import { signalReader } from './launch-signal.js'
import { snapshot } from './quorum.js'
import { DOMAIN } from './field.js'

const labels={
  checking:['Verifying evidence…','Checking the launch, WATCH state and anonymous proofs.'],
  unknown:['No verified signal','Check the launch, roster pin and evidence. No decision is available.'],
  review:['Review requested','At least three credentials reported this fictional link. A moderator should check it.'],
  hold:['Hold for now','At least three credentials passed. The link could still be harmful.'],
  conflict:['Conflicting proofs','Both outcomes verified for this roster. Suppress the signal and investigate.']
}
export class CanarySignal extends HTMLElement {
  #reader=signalReader()
  #version=0
  #queue=Promise.resolve()
  #draw(state){
    const root=this.shadowRoot
    this.setAttribute('data-state',state)
    root.querySelector('strong').textContent=labels[state][0]
    root.querySelector('p').textContent=labels[state][1]
    root.querySelector('small').textContent=state==='review'||state==='hold'?
      '13 proofs checked · Exact tally withheld':'Decision unavailable'
  }
  constructor(){
    super()
    const root=this.attachShadow({mode:'open'})
    root.innerHTML=`<style>
      :host{display:block;color:#163528;font:500 15px/1.5 "DM Sans Variable",system-ui,sans-serif}
      article{padding:22px;background:#f0f2ee;border:1px solid #d7dfd7;border-radius:17px}
      :host([data-state=review]) article{background:#fff3c7;border-color:#edcf66}
      :host([data-state=hold]) article{background:#e9eff9;border-color:#c8d6e9}
      :host([data-state=conflict]) article{background:#ffebe4;border-color:#ebb7a7}
      div{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-weight:800}
      span{font-size:10px;font-weight:750;letter-spacing:.06em;border:1px solid #34534266;padding:3px 6px;border-radius:6px}
      strong{display:block;font:800 clamp(23px,3vw,29px)/1.2 "Manrope Variable",system-ui,sans-serif;letter-spacing:-.045em;margin:20px 0 6px}
      code{overflow-wrap:anywhere;font:500 14px/1.5 "IBM Plex Mono",monospace}
      p{margin:13px 0 16px;font-size:15px}
      small{display:block;border-top:1px solid #23453229;padding-top:12px;font-size:13px;font-weight:660}
    </style><article aria-live="polite"><div>Canary · Claim link <span>Simulation</span></div>
      <strong></strong><code></code><p></p><small></small></article>`
    root.querySelector('code').textContent=DOMAIN.replaceAll('.','[.]')
    root.querySelector('strong').textContent=labels.unknown[0]
    root.querySelector('p').textContent=labels.unknown[1]
  }
  connectedCallback(){if(!this.hasAttribute('data-state'))this.#draw('unknown')}
  check(context,card){
    const n=++this.#version
    this.#draw('checking')
    let input
    try{input=[snapshot(context),snapshot(card)]}catch{/* rejected below */}
    const run=async()=>{
      let result
      try{result=await this.#reader(...input)}
      catch{result=Object.freeze({state:'unknown'})}
      if(n===this.#version)this.#draw(result.state)
      return result
    }
    return this.#queue=this.#queue.then(run,run)
  }
}
if(!customElements.get('canary-signal'))customElements.define('canary-signal',CanarySignal)
