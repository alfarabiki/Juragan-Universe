/* V30: event envelope + command idempotency over kitchen-v29.
   Every accepted/rejected command and every ledger/diamond posting, order transition and day change
   becomes an event {eventId,type,schemaVersion,tick,day,minute,entity,causationId,correlationId,source,payload}.
   Events are a deterministic projection (no Date.now, no RNG): authority stays in the wrapped engine.
   ponytail: projection diffs state around each command/tick step; move emission into engine call sites
   when the single-minute phase scheduler lands (V37). */
(function(root){'use strict'
const base=typeof module!=='undefined'?require('./kitchen-v29'):root.JU
const SCHEMA=1,LOG_MAX=600,IDEM_MAX=400
const CATALOG={
 'command.accepted':{source:'JU.action',entity:'player',payload:['type','msg'],subscribers:['ui.toast','kitchen29.history']},
 'command.rejected':{source:'JU.action',entity:'player',payload:['type','msg'],subscribers:['ui.toast']},
 'command.duplicate':{source:'JU.action',entity:'player',payload:['type','requestId'],subscribers:['ui.toast']},
 'ledger.posted':{source:'engine/* ledger',entity:'business',payload:['delta','desc','cash'],subscribers:['ui.cash','finance.report','valid.cashInvariant']},
 'diamond.posted':{source:'engine diamondLog',entity:'player',payload:['delta','desc','diamond'],subscribers:['ui.diamond','valid.diamondInvariant']},
 'order.placed':{source:'engine.spawn',entity:'npc',payload:['order','recipe','seat','price'],subscribers:['warung-view','ui.service']},
 'order.stage':{source:'engine.cook/tick',entity:'npc',payload:['order','from','to','station'],subscribers:['warung-view','ui.service']},
 'order.served':{source:'engine.serve',entity:'npc',payload:['order','recipe','seat'],subscribers:['warung-view','kitchen29.dishes']},
 'order.closed':{source:'engine.tick/kitchenCancel',entity:'npc',payload:['order','stage','reason'],subscribers:['npc.loyalty','ui.service']},
 'day.started':{source:'engine.tick midnight',entity:'world',payload:['day'],subscribers:['rent','membership','household','market']},
 'equipment.bought':{source:'kitchen-v34 buyEquipment/kitchenExpand',entity:'business',payload:['id','kind','price'],subscribers:['ui.warung','warung-view','valid.equipment']},
 'equipment.sold':{source:'kitchen-v34 sellEquipment',entity:'business',payload:['id','kind','refund'],subscribers:['ui.warung','warung-view','valid.equipment']},
 'gas.empty':{source:'kitchen-v34 cook/tick',entity:'business',payload:['id','fuelLeft'],subscribers:['ui.warung','warung-view']}
}
function migrate(s){base.migrate(s)
 if(!s.bus)s.bus={version:1,seq:0,log:[],idem:[],seen:{ledger:s.ledger.length,diamond:s.diamondLog.length}}
 return s}
function create(n,seed){return migrate(base.create(n,seed))}
function emit(s,type,entity,payload,cause){let b=s.bus,id='ev'+(++b.seq)
 b.log.push({eventId:id,type,schemaVersion:SCHEMA,tick:s.t,day:s.day,minute:s.minute,entity,causationId:cause.causationId||null,correlationId:cause.correlationId||id,source:CATALOG[type].source,payload})
 if(b.log.length>LOG_MAX)b.log.splice(0,b.log.length-LOG_MAX)
 return id}
const orderView=s=>new Map(s.orders.map(o=>[o.id,{stage:o.stage,npc:o.npc,recipe:o.recipe,seat:o.seat,station:o.station,price:o.price}]))
// Derive events from state change between two snapshots; cause links them to the command or tick.
function project(s,before,cause){let b=s.bus
 for(;b.seen.ledger<s.ledger.length;b.seen.ledger++){let l=s.ledger[b.seen.ledger];emit(s,'ledger.posted','business',{delta:l.delta,desc:l.desc,cash:s.cash},cause)}
 for(;b.seen.diamond<s.diamondLog.length;b.seen.diamond++){let l=s.diamondLog[b.seen.diamond];emit(s,'diamond.posted','player',{delta:l.delta,desc:l.desc,diamond:s.diamond},cause)}
 let after=orderView(s),dining=new Set((s.kitchen?.dining||[]).map(d=>d.npc))
 for(let [id,o] of after){let p=before.orders.get(id)
  if(!p)emit(s,'order.placed','npc:'+o.npc,{order:id,recipe:o.recipe,seat:o.seat,price:o.price},cause)
  else if(p.stage!==o.stage)emit(s,'order.stage','npc:'+o.npc,{order:id,from:p.stage,to:o.stage,station:o.station??null},cause)}
 for(let [id,p] of before.orders)if(!after.has(id)){
  if(dining.has(p.npc)&&!before.dining.has(p.npc))emit(s,'order.served','npc:'+p.npc,{order:id,recipe:p.recipe,seat:p.seat},cause)
  else emit(s,'order.closed','npc:'+p.npc,{order:id,stage:p.stage,reason:cause.command==='kitchenCancel'?'cancelled':'left'},cause)}
 if(s.day!==before.day)emit(s,'day.started','world',{day:s.day},cause)}
const snap=s=>({orders:orderView(s),dining:new Set((s.kitchen?.dining||[]).map(d=>d.npc)),day:s.day})
// envelope(inner): idempotency + command/projection events around inner(s,a,next); next is the wrapped kitchen-v29 action.
// inner may return r.events=[{type,entity,payload}] (catalog types) emitted after the projection, caused by the command.
const envelope=inner=>function action(s,a){migrate(s)
 let b=s.bus,rid=a&&typeof a.requestId==='string'&&a.requestId.slice(0,64)
 if(rid){let hit=b.idem.find(x=>x.id===rid)
  if(hit){emit(s,'command.duplicate','player',{type:a.type,requestId:rid},{correlationId:a.correlationId})
   return {...hit.result,duplicate:true}}}
 let before=snap(s),r=inner(s,a,base.action),extra=r&&r.events
 if(extra){r={...r};delete r.events}
 let cmd=emit(s,r&&r.ok?'command.accepted':'command.rejected','player',{type:a&&a.type,msg:r&&r.msg},{correlationId:a&&a.correlationId})
 if(r&&r.ok){let cause={causationId:cmd,correlationId:(a&&a.correlationId)||cmd,command:a.type};project(s,before,cause);for(let e of extra||[])emit(s,e.type,e.entity,e.payload,cause)}
 if(rid){b.idem.push({id:rid,result:{ok:!!(r&&r.ok),msg:r&&r.msg}});if(b.idem.length>IDEM_MAX)b.idem.shift()}
 return r}
const action=envelope((s,a,next)=>next(s,a))
function tick(s,n=1){migrate(s)
 for(let i=0,m=Math.min(3600,Math.max(0,Math.floor(n)));i<m;i++){let before=snap(s)
  base.tick(s,1)
  project(s,before,{correlationId:'tick:'+s.t})}}
function valid(s){try{if(!base.valid(s))return false
 if(!s.bus)return true
 let b=s.bus,ids=b.log.map(e=>+e.eventId.slice(2))
 return b.version===1&&Number.isSafeInteger(b.seq)&&b.log.length<=LOG_MAX&&b.idem.length<=IDEM_MAX&&ids.every((x,i)=>x<=b.seq&&(!i||x>ids[i-1]))&&b.seen.ledger<=s.ledger.length&&b.seen.diamond<=s.diamondLog.length
 }catch{return false}}
const api={...base,create,migrate,action,tick,valid,eventCatalog:CATALOG,envelope,emit}
if(typeof module!=='undefined')module.exports=api
else root.JU=api
})(globalThis)
