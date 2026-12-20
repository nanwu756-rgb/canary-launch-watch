import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { check } from '../src/audit.js'
import { checkJoin } from '../src/join.js'
import { digest, exactFields, requireThat } from '../src/policy.js'
import { ROOM, LOCAL, CHAIN, launch, roomPolicy, head, isId, preflight } from '../src/room-policy.js'
import { replayLedger } from '../scripts/ledger.js'
import { authenticate, readEligibility, challenge } from './eligibility.js'

const randomId=()=> '0x'+randomBytes(32).toString('hex')
export function store(filename=':memory:', {allowEOA=false, origin='http://127.0.0.1:43181'}={}) {
  const db=new DatabaseSync(filename)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, seats INTEGER, mode TEXT, meta TEXT);
    CREATE TABLE IF NOT EXISTS invites(room TEXT REFERENCES rooms(id), hash TEXT, PRIMARY KEY(room,hash));
    CREATE TABLE IF NOT EXISTS joins(room TEXT REFERENCES rooms(id), member TEXT, accountTag TEXT,
      PRIMARY KEY(room, member), UNIQUE(room, accountTag));
    CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, room TEXT REFERENCES rooms(id),
      nullifier TEXT, record TEXT, UNIQUE(room,nullifier));
  `)
  const stmt=s=>db.prepare(s)
  const tickets=new Map()
  function transaction(action){
    db.exec('BEGIN IMMEDIATE')
    try {
      const result=action()
      db.exec('COMMIT')
      return result
    } catch(e) {db.exec('ROLLBACK');throw e}
  }
  function get(id){
    const row=isId(id) && stmt('SELECT * FROM rooms WHERE id=?').get(id)
    requireThat(row,'Room not found')
    return row
  }
  function create(seats, mode=LOCAL){
    requireThat(Number.isInteger(seats) && seats>=3 && seats<=8,'Use 3 to 8 seats')
    requireThat(mode===LOCAL || (mode===CHAIN && allowEOA),'Wallet enrollment disabled')
    if (mode===CHAIN) requireThat(preflight(seats).ready,'Insufficient holder pool')
    const id=randomId(), invites=Array.from({length:seats}, randomId)
    transaction(()=>{
      stmt('INSERT INTO rooms VALUES(?,?,?,NULL)').run(id,seats,mode)
      for (const secret of invites) stmt('INSERT INTO invites VALUES(?,?)').run(id,digest(secret))
    })
    return {id,invites}
  }
  const roster=id=>stmt('SELECT member FROM joins WHERE room=? ORDER BY member').all(id).map(r=>r.member)
  async function freeze(id) {
    const room=get(id)
    if(room.meta) return JSON.parse(room.meta)
    const members=roster(id)
    if (members.length<room.seats) return null
    const ledger=room.mode===LOCAL?await replayLedger(id,members):null
    const meta={format:ROOM,roomId:id,asset:launch,mode:room.mode,members,ledger}
    roomPolicy(meta)
    stmt('UPDATE rooms SET meta=? WHERE id=? AND meta IS NULL').run(JSON.stringify(meta),id)
    return meta
  }
  function ticket(id, data) {
    requireThat(allowEOA && get(id).mode===CHAIN, 'Wallet enrollment disabled')
    exactFields(data,['address','commitment','invite'])
    inviteHash(id,data.invite)
    for (const [key,t] of tickets) if (Date.now()>=t.expires) tickets.delete(key)
    requireThat(tickets.size<100,'Too many pending challenges')
    const t=challenge(origin,id,data.commitment,data.address)
    tickets.set(t.nonce,{...t,seat:digest(data.invite)})
    return {nonce:t.nonce,message:t.message}
  }
  function inviteHash(id,invite){
    requireThat(isId(invite) && stmt('SELECT 1 FROM invites WHERE room=? AND hash=?').get(id,digest(invite)),
      'Invitation invalid or used')
    return digest(invite)
  }
  async function enroll(id,data){
    const wallet=get(id).mode===CHAIN
    exactFields(data,wallet?['invite','member','proof','signature','nonce']:['invite','member','proof'])
    const seat=inviteHash(id,data.invite)
    const {member,proof}=data
    await checkJoin(id,seat,member,proof)
    let tag=null
    if(wallet) {
      const t=tickets.get(data.nonce)
      requireThat(allowEOA && t && t.roomId===id && t.commitment===member && t.seat===seat,'Challenge mismatch')
      tickets.delete(data.nonce)
      authenticate(t,data.signature)
      await readEligibility(t.address)
      tag=digest([id,t.address])
    }
    transaction(()=>{
      requireThat(stmt('DELETE FROM invites WHERE room=? AND hash=?').run(id,seat).changes===1,'Invitation invalid or used')
      const n=stmt('INSERT OR IGNORE INTO joins VALUES(?,?,?)').run(id,member,tag).changes
      requireThat(n===1,'Duplicate enrollment')
    })
    return view(id)
  }
  function readBoard(meta){
    const p=roomPolicy(meta)
    const records=stmt('SELECT record FROM reports WHERE room=? ORDER BY id').all(meta.roomId).map(r=>JSON.parse(r.record))
    return {meta,pin:p.pin,records,head:head(p.pin,records)}
  }
  async function view(id){
    const room=get(id)
    const meta=await freeze(id)
    return {id,seats:room.seats,mode:room.mode,enrolled:roster(id).length,board:meta?readBoard(meta):null}
  }
  async function report(id,data){
    const record=structuredClone(data)
    const meta=await freeze(id)
    requireThat(meta,'Enrollment is still open')
    const p=roomPolicy(meta)
    const used=new Set(stmt('SELECT nullifier FROM reports WHERE room=?').all(id).map(r=>r.nullifier))
    await check(p,record,used)
    // The SQLite constraint arbitrates independent connections after async proof checks.
    return transaction(()=>{
      const n=stmt('INSERT OR IGNORE INTO reports(room,nullifier,record) VALUES(?,?,?)')
        .run(id,record.proof.nullifier,JSON.stringify(record)).changes
      requireThat(n===1,'Duplicate nullifier')
      const board=readBoard(meta)
      return {pin:p.pin,size:board.records.length,head:board.head}
    })
  }
  return {create,enroll,view,report,ticket,close:()=>db.close()}
}
