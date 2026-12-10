#!/usr/bin/env node
// V30.4 UI command map: static extraction of UI-emitted vs engine-handled action types,
// plus dynamic probes against the current runtime entry (V34: src/kitchen-v34.js over core-v30; was kitchen-v29 in V30.4). `node tools/ui_command_map.cjs` writes docs/UI-COMMAND-MAP.json.
'use strict'
const fs=require('fs'),path=require('path')
const root=path.resolve(__dirname,'..')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const srcFiles=fs.readdirSync(path.join(root,'src')).filter(f=>f.endsWith('.js')).sort().map(f=>'src/'+f)
const scanned=[...srcFiles,'index.html','owner.html']
const ENTRY='src/kitchen-v34.js'
const add=(map,k,f)=>{(map[k]??=new Set()).add(f)}

// Emitters: files that dispatch through JU.action or render data-act buttons.
function extractEmitted(){
  const emitted={},paramful=new Set(),emitters=[]
  for(const f of scanned){
    const t=read(f)
    if(!/JU\.action\(|data-act/.test(t))continue
    emitters.push(f)
    for(const m of t.matchAll(/\btype:\s*([^,}]+)([,}])/g))
      for(const q of m[1].matchAll(/'(\w+)'/g)){add(emitted,q[1],f);if(m[2]===',')paramful.add(q[1])}
  }
  return {emitted,paramful,emitters}
}

// UI-local: types intercepted by the ui.js click handler before the JU.action(s,a) dispatch.
function extractUiLocal(){
  const t=read('src/ui.js'),start=t.indexOf("addEventListener('click'"),end=t.indexOf('let result=JU.action(s,a)')
  if(start<0||end<start)throw Error('ui.js click dispatch marker not found; update tools/ui_command_map.cjs')
  const body=t.slice(start,end),local=new Set()
  for(const m of body.matchAll(/a\.type\s*===\s*'(\w+)'/g))local.add(m[1])
  for(const m of body.matchAll(/\[([^\]]*)\]\.includes\(a\.type\)/g))for(const q of m[1].matchAll(/'(\w+)'/g))local.add(q[1])
  return local
}

// Handlers: case labels and a.type comparisons in engine-chain modules (everything except ui.js).
function extractHandled(){
  const handled={}
  for(const f of srcFiles){
    if(f==='src/ui.js')continue
    const t=read(f)
    for(const re of [/case\s*'(\w+)'/g,/\ba\??\.type\s*===\s*'(\w+)'/g,/\[([^\]]*)\]\.includes\(a\.type\)/g])
      for(const m of t.matchAll(re))for(const q of (m[1].includes("'")?[...m[1].matchAll(/'(\w+)'/g)].map(x=>x[1]):[m[1]]))add(handled,q,f)
  }
  return handled
}

// Panels: every data-panel / go() target must have a title or a dynamic prefix branch in render().
function extractPanels(){
  const ui=read('src/ui.js'),title=ui.match(/const title=\{([^}]*)\}/)[1]
  const known=new Set([...title.matchAll(/'?([\w-]+)'?:/g)].map(m=>m[1]))
  const targets={}
  for(const f of ['index.html','src/ui.js']){
    const t=read(f)
    for(const m of t.matchAll(/data-panel="([\w-]+)"/g))add(targets,m[1],f)
    for(const m of t.matchAll(/\bgo\([^()]*,'([\w-]+)'\)/g))add(targets,m[1],f)
  }
  return Object.keys(targets).sort().map(p=>({panel:p,linkedIn:[...targets[p]].sort(),renders:known.has(p)}))
}

// Buttons whose CSS min-height/height is below 44px (report only).
function extractSmallTargets(){
  const css=read('src/style.css'),out=[]
  for(const m of css.matchAll(/([^{}]*button[^{}]*|[^{}]*roomspot[^{}]*|[^{}]*maplabel[^{}]*)\{([^{}]*)\}/g)){
    const h=m[2].match(/(?:^|;)\s*(?:min-)?height:\s*(\d+)px/)
    if(h&&+h[1]<44)out.push({selector:m[1].trim(),px:+h[1]})
  }
  return out
}

const JUNK={id:-1,room:-1,slot:-1,item:'zz',recipe:'zz',key:'zz',kind:'zz',sector:'zz',supplier:'zz',job:'zz',sku:'zz',receipt:'zz',choice:'zz',qty:-1,price:-1,cost:-1,value:'zz',x:-1,y:-1,credit:'zz'}
const ADVERSARIAL=Object.fromEntries(Object.entries(JUNK).map(([k,v])=>[k,typeof v==='string'?'constructor':1e308]))
// s.bus is the V30 audit log: a rejected command appends command.rejected by design, so it is excluded from the no-mutation check.
const gameState=s=>{const {bus,...rest}=s;return JSON.stringify(rest)}
const money=s=>JSON.stringify([s.cash,s.initialCash,s.ledger,s.diamond,s.initialDiamond,s.diamondLog,s.receipts])

function fixtures(J){
  const fresh=J.create('Adi',42)
  const open=J.create('Adi',42)
  for(const k of Object.keys(open.business))open.business[k].open=true
  open.cafe.open=true;open.xp=120;open.rooms[0].owned=true
  open.cash+=5000000;open.initialCash+=5000000
  if(!J.valid(fresh)||!J.valid(open))throw Error('probe fixture invalid')
  return {fresh,open}
}

function probe(J,base,a){
  const s=structuredClone(base),before=gameState(s),m0=money(s),globals=new Set(Object.getOwnPropertyNames(Object))
  let r,out
  try{r=J.action(s,a);out={ok:r&&r.ok,msg:r&&r.msg}}catch(e){out={threw:String(e&&e.message||e)}}
  // Prototype-key params can write onto the global Object constructor; record and undo so probes stay independent.
  const leaked=Object.getOwnPropertyNames(Object).filter(k=>!globals.has(k))
  if(leaked.length){out.pollutesGlobal=leaked.map(k=>'Object.'+k);for(const k of leaked)delete Object[k]}
  if(out.threw)return out
  if(!(r&&typeof r.ok==='boolean'&&typeof r.msg==='string'&&r.msg))out.badShape=true
  if(r&&r.ok===false){out.mutatesMoney=money(s)!==m0;out.mutatesState=gameState(s)!==before}
  return out
}

function build(){
  const J=require(path.join(root,ENTRY))
  const {emitted,paramful,emitters}=extractEmitted(),local=extractUiLocal(),handled=extractHandled(),fx=fixtures(J)
  const unknownMsg=J.action(structuredClone(fx.fresh),{type:'__ju_unknown_probe__'}).msg
  const types=[...new Set([...Object.keys(emitted),...Object.keys(handled)])].sort()
  const commands=types.map(type=>{
    const e={type,emittedIn:[...(emitted[type]||[])].sort(),handledIn:[...(handled[type]||[])].sort(),uiLocal:local.has(type),paramless:!!emitted[type]&&!paramful.has(type)}
    if(e.uiLocal)return e
    const probes={}
    for(const [fn,st] of Object.entries(fx))probes[fn]={missing:probe(J,st,{type}),junk:probe(J,st,{type,...JUNK}),adversarial:probe(J,st,{type,...ADVERSARIAL})}
    const all=Object.values(probes).flatMap(p=>[p.missing,p.junk]),adv=Object.values(probes).map(p=>p.adversarial)
    e.invalidParamResult=probes.fresh.missing.threw?{threw:probes.fresh.missing.threw}:{ok:probes.fresh.missing.ok,msg:probes.fresh.missing.msg}
    e.engineHandles=[...all,...adv].some(r=>!r.threw&&r.msg!==unknownMsg)
    e.throws=all.some(r=>r.threw)
    e.badShape=all.some(r=>r.badShape)
    e.acceptsInvalidParams=!e.paramless&&all.some(r=>r.ok===true)
    e.mutatesOnFailure=all.some(r=>r.mutatesMoney)
    e.mutatesStateOnFailure=all.some(r=>r.mutatesState)
    e.adversarialThrows=adv.some(r=>r.threw)
    e.adversarialAccepted=!e.paramless&&adv.some(r=>r.ok===true)
    e.adversarialMutatesMoney=adv.some(r=>r.mutatesMoney)
    e.adversarialPollutesGlobal=adv.some(r=>r.pollutesGlobal)
    e.probes=probes
    return e
  })
  const pick=f=>commands.filter(f).map(c=>c.type)
  const emittedEngine=commands.filter(c=>c.emittedIn.length&&!c.uiLocal)
  const summary={
    emitters,emittedCount:pick(c=>c.emittedIn.length).length,uiLocalCount:pick(c=>c.uiLocal).length,
    engineDispatchedCount:emittedEngine.length,handledStaticCount:pick(c=>c.handledIn.length).length,unknownActionMsg:unknownMsg,
    deadButtons:emittedEngine.filter(c=>!c.engineHandles).map(c=>c.type),
    unreachable:pick(c=>c.handledIn.length&&!c.emittedIn.length),
    throwing:emittedEngine.filter(c=>c.throws).map(c=>c.type),
    badShape:emittedEngine.filter(c=>c.badShape).map(c=>c.type),
    acceptsInvalidParams:emittedEngine.filter(c=>c.acceptsInvalidParams).map(c=>c.type),
    mutatesMoneyOnFailure:emittedEngine.filter(c=>c.mutatesOnFailure).map(c=>c.type),
    mutatesStateOnFailure:emittedEngine.filter(c=>c.mutatesStateOnFailure).map(c=>c.type),
    adversarialThrows:emittedEngine.filter(c=>c.adversarialThrows).map(c=>c.type),
    adversarialAccepted:emittedEngine.filter(c=>c.adversarialAccepted).map(c=>c.type),
    adversarialMutatesMoney:emittedEngine.filter(c=>c.adversarialMutatesMoney).map(c=>c.type),
    adversarialPollutesGlobal:emittedEngine.filter(c=>c.adversarialPollutesGlobal).map(c=>c.type)
  }
  const panels=extractPanels()
  summary.deadPanels=panels.filter(p=>!p.renders).map(p=>p.panel)
  return {schema:1,task:'V30.4',entry:ENTRY,fixtures:'fresh=create(Adi,42); open=fresh with all sectors+cafe open, xp 120, room 1 owned, +Rp5jt initial cash',probeParams:{junk:JUNK,adversarial:ADVERSARIAL},summary,commands,panels,smallTouchTargets:extractSmallTargets()}
}

module.exports={build}
if(require.main===module){
  const map=build(),out=path.join(root,'docs/UI-COMMAND-MAP.json')
  fs.writeFileSync(out,JSON.stringify(map,null,1)+'\n')
  const s=map.summary
  console.log(`emitted=${s.emittedCount} uiLocal=${s.uiLocalCount} engineDispatched=${s.engineDispatchedCount} handledStatic=${s.handledStaticCount}`)
  for(const k of ['deadButtons','unreachable','throwing','badShape','acceptsInvalidParams','mutatesMoneyOnFailure','mutatesStateOnFailure','adversarialThrows','adversarialAccepted','adversarialMutatesMoney','adversarialPollutesGlobal','deadPanels'])console.log(k+': '+(s[k].join(', ')||'-'))
  console.log('wrote '+path.relative(root,out))
}
