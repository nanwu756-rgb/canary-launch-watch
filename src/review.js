import film from '../docs/example/five-seats.json'
import receipt from '../docs/example/five-receipt.json'
import { head } from './room-policy.js'

export function review({show,run,download}){
  show('Verify a saved room',`
    <p>Check the five-pass ROOM rehearsal, or select your own files. Both stay in this browser.</p>
    <div class="box" style="margin-bottom:16px">
      <div class="heading"><h3>Sample · Room ${film.meta.roomId.slice(2,8).toUpperCase()}</h3><span class="badge">5 test seats</span></div>
      <p class="smallcap">The reference receipt is bundled for this demonstration. Keep real receipts independently.</p>
      <div class="proof-actions">
        <button id="film-run" class="primary">Verify five-seat log</button>
        <button id="omit-run" class="outline">Test a missing report</button>
      </div>
    </div>
    <div id="review-status" aria-live="polite"></div>
    <details><summary>Verify my own log and receipt</summary>
      <form id="review-files">
        <label>Room export<input type="file" accept=".json" id="room-file" required></label>
        <label>Independently saved receipt<input type="file" accept=".json" id="receipt-file" required></label>
        <button class="outline wide">Verify both files locally</button>
      </form>
    </details>
    <div class="proof-actions"><button id="film-log" class="outline">Download log</button>
      <button id="film-receipt" class="outline">Download receipt</button></div>
    <p class="smallcap">Checks the policy, membership proofs, uniqueness and history. Use the CLI for the separate Solidity and testnet state checks.</p>`)
  const $=id=>document.getElementById(id)
  const status=$('review-status')
  const buttons=[...document.querySelectorAll('#modal button:not(.close)')]
  async function verifyLog(task){
    buttons.forEach(b=>b.disabled=true)
    status.className='box'
    status.textContent='Checking proofs and receipt…'
    try {
      const text=await task()
      status.className='success'
      status.textContent=text
    } catch {
      status.className='alert'
      status.textContent='Verification failed. Check the room format, proof data and matching receipt.'
    } finally {buttons.forEach(b=>b.disabled=false)}
  }
  async function audit(board,anchor){
    if(board?.meta?.mode!=='invited-local-evm'||!anchor || typeof anchor!=='object')throw Error('Receipt required')
    const result=await run({op:'audit',board,anchor})
    return result.verified+' verified · '+result.review.length+' domain(s) for review · Receipt matches through entry '+anchor.size+'.'
  }
  $('film-run').onclick=()=>verifyLog(()=>audit(film,receipt))
  $('omit-run').onclick=()=>verifyLog(async()=>{
    const board=structuredClone(film)
    board.records.pop()
    board.head=head(board.pin,board.records)
    const without=await run({op:'audit',board})
    try {await audit(board,receipt)}
    catch(e) {
      if(e.message==='History conflict with saved receipt')
        return 'Omission detected. The remaining '+without.verified+' proofs are valid, but the saved three-entry receipt rejects the shortened log.'
      throw e
    }
    throw Error('Edited log passed unexpectedly')
  })
  $('film-log').onclick=()=>download('film-room',film)
  $('film-receipt').onclick=()=>download('film-receipt',receipt)
  $('review-files').onsubmit=e=>{
    e.preventDefault()
    verifyLog(async()=>{
      const a=$('room-file').files[0], b=$('receipt-file').files[0]
      if(a.size>131072 || b.size>1024) throw Error('File too large')
      return audit(JSON.parse(await a.text()),JSON.parse(await b.text()))
    })
  }
}
