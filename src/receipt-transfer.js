// SPDX-License-Identifier: GPL-3.0-only
// A one-use, same-origin mailbox. The popup transfers a port, not a receipt.
// Only a user-initiated call on the signal page can put a receipt on that port.
const READY = 'canary/moderator-ready/1'
export const ROUND = '#round'

export function openModerator(data, report, host=window) {
  const child=host.open('/moderator.html'+ROUND,'_blank')
  if(!child){report('New tab blocked. Allow pop-ups or use Inspect data to save a private test receipt.');return}
  let timer
  function stop(){
    host.removeEventListener('message',ready)
    host.clearTimeout(timer)
  }
  function ready(e){
    if(e.source!==child || e.origin!==host.location.origin || e.data!==READY || e.ports.length!==1)return
    stop()
    const port=e.ports[0]
    try{
      port.postMessage(data)
      report('Receipt passed locally. Check the new tab for the verification result.')
    }catch{report('Transfer interrupted. Use Inspect data to save a private test receipt.')}
    finally{port.close()}
  }
  host.addEventListener('message',ready)
  timer=host.setTimeout(()=>{
    stop()
    report('Transfer expired. Try again or use Inspect data to save a private test receipt.')
  },30000)
  return stop
}

export function takeReceipt() {
  return new Promise((resolve,reject)=>{
    const sender=window.opener
    if(!sender || sender===window)return reject(Error('Open the round from Canary'))
    const {port1,port2}=new MessageChannel()
    const done=()=>{
      clearTimeout(timer)
      port1.close()
      port2.close()
    }
    const fail=()=>{done();reject(Error('Local transfer unavailable'))}
    const timer=setTimeout(fail,30000)
    port1.onmessage=e=>{done();resolve(e.data)}
    port1.onmessageerror=fail
    try{
      sender.postMessage(READY,location.origin,[port2])
      window.opener=null
    }catch{fail()}
  })
}
