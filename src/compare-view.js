// SPDX-License-Identifier: GPL-3.0-only
// Always require a pin supplied independently from both public files.
import { isId } from './room-policy.js'
import { requireThat } from './policy.js'
import { compareCards } from './quorum.js'
import pins from '../docs/example/signal-pins.json' with {type:'json'}

export async function publicFile(file){
  requireThat(file&&file.size>0&&file.size<=24576,'Use a JSON card up to 24 KiB')
  return JSON.parse(await file.text())
}
const $=id=>document.getElementById(id)
export function compareView(show,save,display){
  show('Did both readers see the same vote?',`<p>Compare two public cards against one trusted roster pin. Matching decision IDs reveal overlap. Opposing outcomes block this roster. Do not share a private receipt.</p>
  <details id="pair-demo"><summary>Try the two conflicting samples</summary>
    <p>Save both cards, then choose them below. This test pin represents the pre-agreed group.</p>
    <div class="sample-pair"><button id="left-card" class="text">Save card A</button><button id="right-card" class="text">Save card B</button><button id="demo-pin" class="text">Use test pin</button></div>
    <code>${pins.conflict}</code>
  </details>
  <form id="pair-form">
    <label>Reader A · Public card<input id="left-file" type="file" accept=".json" required></label>
    <label>Reader B · Public card<input id="right-file" type="file" accept=".json" required></label>
    <label>Trusted roster pin<input id="pair-pin" autocomplete="off" spellcheck="false" placeholder="0x…" required></label>
    <p id="pair-summary" role="status">Files stay in this browser. Comparing cards can reveal additional votes.</p>
    <button class="primary" id="check-pair">Verify both cards</button>
  </form>`)
  const form=$('pair-form'),summary=$('pair-summary')
  const current=()=>form.isConnected&&$('panel').open
  for(const [i,name] of ['left','right'].entries()){
    $(name+'-card').onclick=async()=>{
      try{
        const {default:cards}=await import('../docs/example/signal-conflict.json')
        if(current())save(cards[i],'reader-'+(i?'B':'A'))
      }catch{summary.textContent='Could not load the two test files.'}
    }
  }
  $('demo-pin').onclick=()=>{$('pair-pin').value=pins.conflict}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(form.inert)return
    form.inert=true
    summary.className=''
    summary.textContent='Verifying both cards against the same roster…'
    try{
      const pin=$('pair-pin').value.trim()
      requireThat(isId(pin),'Invalid pin')
      const [a,b]=await Promise.all(['left','right'].map(name=>publicFile($(name+'-file').files[0])))
      const result=await compareCards(a,b,pin)
      if(!current())return
      $('panel').close()
      await display(a,b,pin,result)
    }catch{
      summary.className='bad'
      summary.textContent='No comparison. Use two valid public cards for this launch and the same trusted pin. The previous preview is unchanged.'
    }finally{form.inert=false}
  }
}
