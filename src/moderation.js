import { exactFields, HOSTS, THRESHOLD, requireThat } from './policy.js'
import { checkReceipt, isId, LOCAL } from './room-policy.js'
import { LIVE_WATCH, LOCAL_WATCH } from './watch.js'

export const actions=Object.freeze({
  hold:'Keep investigating',
  caution:'Prepare a caution',
  close:'Close without notice'
})

// Keep only the authenticated aggregate in the moderator view. A Field log
// is complete, so there are no later prefixes to accept under the same pin.
const fieldResults=new WeakMap()
export async function fieldReview(receipt){
  const {verifyField}=await import('./field.js')
  const summary=Object.freeze(await verifyField(receipt))
  const {pin,head}=summary
  const board=Object.freeze({format:'canary/field-review/1',pin,head})
  const anchor=Object.freeze({format:'canary/field-anchor/1',pin,head})
  const result=Object.freeze({field:summary,verified:summary.reports,anchor})
  fieldResults.set(board,result)
  return {board,result}
}
export function checkFieldAnchor(board,anchor){
  exactFields(anchor,['format','pin','head'])
  requireThat(fieldResults.has(board)&&anchor.format==='canary/field-anchor/1'&&
    anchor.pin===board.pin&&anchor.head===board.head,'Conflicting Field receipt')
}

// The page calls this only after checking the board and its saved prefix.
export function reviewItems(board,result){
  if(board.format==='canary/field-review/1'){
    requireThat(fieldResults.get(board)===result&&result?.field,'Unverified Field receipt')
    const {domain,reports,review}=result.field
    requireThat(HOSTS.includes(domain)&&review===(reports>=THRESHOLD),'Unexpected Field count')
    return [{host:domain,count:reports,ready:review}]
  }
  const {anchor,counts}=result
  requireThat([LOCAL,LOCAL_WATCH,LIVE_WATCH].includes(board.meta.mode)&&anchor?.size===board.records.length,
    'Unknown report source')
  checkReceipt(board,anchor)
  return HOSTS.map(host=>{
    const count=board.records.filter(r=>r.host===host).length
    requireThat(counts[host]===count&&count<=board.meta.members.length,'Unexpected count')
    return {host,count,ready:count>=THRESHOLD}
  }).sort((a,b)=>b.count-a.count)
}
export function decide(board,result,host,action,checks){
  const item=reviewItems(board,result).find(i=>i.host===host)
  requireThat(item?.ready&&Object.hasOwn(actions,action),'No reviewable case')
  exactFields(checks,['channels','team'])
  requireThat(typeof checks.channels==='boolean'&&typeof checks.team==='boolean','Invalid checklist')
  requireThat(action==='hold'||(checks.channels&&checks.team),'Finish both checks first')
  return {format:'canary/local-review/v1',host,action,count:item.count,checks:{...checks},anchor:{...result.anchor}}
}
export function currentCase(board,result,host,saved){
  if(!saved)return null
  try {
    exactFields(saved,['format','host','action','count','checks','anchor'])
    requireThat(saved.format==='canary/local-review/v1'&&saved.host===host,'Wrong report')
    if(result.field){
      checkFieldAnchor(board,saved.anchor)
      requireThat(saved.count===result.field.reports,'Changed Field result')
      return decide(board,result,host,saved.action,saved.checks)
    }
    checkReceipt(board,saved.anchor)
    const n=board.records.slice(0,saved.anchor.size).filter(x=>x.host===host).length
    requireThat(n===saved.count&&n===result.counts[host],'New information')
    return {...decide(board,result,host,saved.action,saved.checks),anchor:{...saved.anchor}}
  }catch{return null}
}
export function warning(review,language){
  requireThat(review?.action==='caution'&&HOSTS.includes(review.host)&&review.count>=THRESHOLD&&
    review.checks?.channels===true&&review.checks?.team===true,'Review incomplete')
  const name=review.host.replaceAll('.','[.]')
  return language==='zh'?
    '【演练草稿 · 未发布】社区收到关于 '+name+' 的举报，风险尚未确认。核实前请勿访问该域名或按其提示连接钱包。请从项目官方渠道核对活动信息。':
    '[Exercise draft · Unpublished] We received reports about '+name+'. Risk is unconfirmed. Please avoid this domain and its wallet prompts while we investigate. Check the project’s official channels for the announcement.'
}

// Only identifiers and the already-observed receipt go into the fragment.
export function moderatorURL(board){
  requireThat(board.meta.mode===LOCAL&&isId(board.meta.roomId)&&isId(board.pin)&&isId(board.head),'Invalid room')
  return '/moderator.html#room/'+[board.meta.roomId,board.pin,board.records.length,board.head].join('/')
}
export function parseRoom(fragment){
  const parts=fragment.split('/')
  const [kind,id,pin,size,head]=parts
  requireThat(parts.length===5&&kind==='#room'&&isId(id)&&isId(pin)&&isId(head)&&
    /^(0|[1-9][0-9]?)$/.test(size)&&Number(size)<=24,'Invalid room link')
  return {id,anchor:{pin,size:Number(size),head}}
}
