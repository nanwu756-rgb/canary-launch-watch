import { readFile, stat } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { auditRoom, LOCAL } from '../src/room-policy.js'
import { requireThat } from '../src/policy.js'
import { checkEvidence } from '../server/evidence.js'
import { replayLedger } from './ledger.js'
import { makeEvmVerifier } from './evm.js'

async function read(name, limit) {
  const info=await stat(name)
  requireThat(info.isFile() && info.size<=limit,'Invalid input size')
  return JSON.parse(await readFile(name,'utf8'))
}
try {
  const [, ,log, receipt]=process.argv
  requireThat(log && receipt,'Usage: npm run audit:room -- ROOM.json RECEIPT.json')
  const board=await read(log,131072), anchor=await read(receipt,1024)
  requireThat(board.meta?.mode===LOCAL,'Use the separate WATCH auditor for pilot bundles')
  const evidence=await checkEvidence()
  const result=await auditRoom(board,anchor)
  if(board.meta.mode===LOCAL){
    const ledger=await replayLedger(board.meta.roomId,board.meta.members)
    requireThat(isDeepStrictEqual(ledger,board.meta.ledger),'Local EVM allocation mismatch')
  }
  await auditRoom(board,anchor,await makeEvmVerifier())
  console.log(JSON.stringify({
    engines:['Semaphore SDK','Solidity in memory'],mode:board.meta.mode,
    publicState:{block:evidence.sample.blockNumber,verified:evidence.verified,alteredAmountRejected:evidence.blocked},
    replayedLocalSupply:board.meta.ledger?.totalSupply,
    credentialOwnership:'No independent proof of BSC wallet ownership in this export',
    verifiedPrefix:anchor.size,...result
  },null,2))
} catch(e) {
  console.error('Rejected:',e.message)
  process.exitCode=1
} finally {await globalThis.curve_bn128?.terminate()}
