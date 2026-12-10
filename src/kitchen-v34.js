/* V34: independent warung equipment over core-v30.
   Burners are kitchen29.equipment entries (station i == burner i, now with id/paid); cookware (panci/wajan) and
   LPG 3 kg tanks live in s.kitchen34. Engine cookReason (s.kitchen34 branch) names the binding constraint:
   burners -> cook hands -> matching cookware -> gas -> ingredients. Gas for a recipe (1 unit per work tick) is
   drawn when cooking starts, so it can never go negative or stall a pot halfway.
   Legacy saves: each old slot becomes burner + serbaguna panci (fits any recipe), one full tank, and the player
   keeps tending every legacy burner (playerSpan) so effective capacity is unchanged; nothing is charged or gifted. */
(function(root){'use strict'
const base=typeof module!=='undefined'?require('./core-v30'):root.JU
const GAS_CAP=200,GAS_REFILL=22000,PAN_REPAIR=15000,SPAN=2
const EQUIPMENT={
 burner:{name:'Kompor 1 tungku',price:140000,max:4},
 panci:{name:'Panci',price:45000,max:4},
 wajan:{name:'Wajan',price:65000,max:4},
 gas:{name:'Tabung LPG 3 kg',price:150000,max:2}}
const TOOLS={nasi:'panci',kopi:'panci',mie:'panci',goreng:'wajan',telur:'wajan',miegoreng:'wajan'}
for(const [k,r] of Object.entries(base.recipes))r.tool=TOOLS[k]||'panci'
const fail=msg=>({ok:false,msg}),ok=(msg,events)=>({ok:true,msg,events})
const nextId=(k,kind)=>kind+'-'+(++k.seq)
const pan=(k,type,paid,legacy)=>({id:nextId(k,type),type,condition:100,uses:0,repair:0,paid,...(legacy?{legacy:true}:{})})
const debit=(s,c,desc)=>{s.cash-=c;s.ledger.push({t:s.t,delta:-c,desc})}

function init(s,legacy){let k=s.kitchen34={version:1,seq:0,playerSpan:legacy?Math.max(SPAN,s.kitchen.stations):SPAN,cookware:[],gas:[]}
 s.kitchen29.equipment.forEach((e,i)=>{e.id=nextId(k,'burner');e.paid=legacy?(base.kitchenPrices[i]||0):0;k.cookware.push(pan(k,'panci',0,legacy))})
 k.gas.push({id:nextId(k,'gas'),fuel:GAS_CAP,paid:0})
 for(const o of s.orders)o.cookware=o.stage==='cooking'?k.cookware[o.station].id:null
 return s}
function migrate(s){base.migrate(s);if(!s.kitchen34)init(s,true);return s}
function create(n,seed){return init(base.create(n,seed),false)}

const count=(s,kind)=>kind==='burner'?s.kitchen.stations:kind==='gas'?s.kitchen34.gas.length:s.kitchen34.cookware.filter(c=>c.type===kind).length
function find(s,id){if(typeof id!=='string')return null;let k=s.kitchen34,i
 if((i=s.kitchen29.equipment.findIndex(e=>e.id===id))>=0)return {kind:'burner',i,item:s.kitchen29.equipment[i]}
 if((i=k.cookware.findIndex(c=>c.id===id))>=0)return {kind:k.cookware[i].type,i,item:k.cookware[i]}
 if((i=k.gas.findIndex(g=>g.id===id))>=0)return {kind:'gas',i,item:k.gas[i]}
 return null}
const busy=(s,f)=>s.orders.some(o=>o.stage==='cooking'&&(f.kind==='burner'?o.station===f.i:o.cookware===f.item.id))
// Single source for UI disabled text and action rejection: action fails iff this returns a reason (same text).
function equipmentReason(s,a){migrate(s);if(!a)return 'Aksi tidak valid'
 if(a.type==='buyEquipment'){if(typeof a.kind!=='string'||!Object.hasOwn(EQUIPMENT,a.kind))return 'Peralatan tidak dikenal'
  let e=EQUIPMENT[a.kind];if(count(s,a.kind)>=e.max)return e.name+' sudah maksimal ('+e.max+')';return s.cash<e.price?'Uang belum cukup':null}
 if(a.type==='kitchenExpand'){if(s.kitchen.stations>=base.kitchenMax)return 'Kapasitas dapur maksimal';if(count(s,'panci')>=EQUIPMENT.panci.max)return 'Panci sudah maksimal ('+EQUIPMENT.panci.max+')'
  return s.cash<base.kitchenPrices[s.kitchen.stations]?'Uang belum cukup':null}
 let f=find(s,a.id)
 if(a.type==='sellEquipment'){if(!f)return 'Peralatan tidak ditemukan';if(busy(s,f))return 'Sedang dipakai'
  if(f.kind==='burner'&&s.kitchen.stations<=1)return 'Sisakan satu kompor';if(f.kind==='gas'&&s.kitchen34.gas.length<=1)return 'Sisakan satu tabung gas'
  if(f.item.repair)return 'Sedang diservis';return f.item.paid?null:'Peralatan bawaan tidak dijual'}
 if(a.type==='gasRefill'){if(!f||f.kind!=='gas')return 'Tabung tidak ditemukan';if(f.item.fuel>GAS_CAP/4)return 'Masih berisi — tukar saat ≤25%';return s.cash<GAS_REFILL?'Uang belum cukup':null}
 if(a.type==='cookwareRepair'){if(!f||f.kind==='burner'||f.kind==='gas')return 'Peralatan tidak ditemukan';if(busy(s,f))return 'Sedang dipakai'
  if(f.item.repair)return 'Sedang diservis';if(f.item.condition===100)return 'Masih prima';return s.cash<PAN_REPAIR?'Uang belum cukup':null}
 return 'Aksi tidak dikenal'}

const bought=(id,kind,price)=>({type:'equipment.bought',entity:'business',payload:{id,kind,price}})
function own(s,a,next){let k=s.kitchen34,why
 switch(a&&a.type){
 case 'buyEquipment':{if((why=equipmentReason(s,a)))return fail(why);let e=EQUIPMENT[a.kind],item
  debit(s,e.price,'Beli '+e.name.toLowerCase())
  if(a.kind==='burner'){item={condition:100,uses:0,repair:0,id:nextId(k,'burner'),paid:e.price};s.kitchen29.equipment.push(item);s.kitchen.stations++}
  else if(a.kind==='gas'){item={id:nextId(k,'gas'),fuel:GAS_CAP,paid:e.price};k.gas.push(item)}
  else{item=pan(k,a.kind,e.price);k.cookware.push(item)}
  return ok(e.name+' dibeli',[bought(item.id,a.kind,e.price)])}
 case 'sellEquipment':{if((why=equipmentReason(s,a)))return fail(why);let f=find(s,a.id),refund=Math.floor(f.item.paid/2)
  s.cash+=refund;s.ledger.push({t:s.t,delta:refund,desc:'Jual '+EQUIPMENT[f.kind].name.toLowerCase()})
  if(f.kind==='burner'){s.kitchen29.equipment.splice(f.i,1);s.kitchen.stations--;for(const o of s.orders)if(o.stage==='cooking'&&o.station>f.i)o.station--}
  else(f.kind==='gas'?k.gas:k.cookware).splice(f.i,1)
  return ok(EQUIPMENT[f.kind].name+' dijual '+refund,[{type:'equipment.sold',entity:'business',payload:{id:f.item.id,kind:f.kind,refund}}])}
 case 'gasRefill':{if((why=equipmentReason(s,a)))return fail(why);debit(s,GAS_REFILL,'Isi ulang LPG 3 kg');find(s,a.id).item.fuel=GAS_CAP;return ok('Tabung gas penuh')}
 case 'cookwareRepair':{if((why=equipmentReason(s,a)))return fail(why);let c=find(s,a.id).item;debit(s,PAN_REPAIR,'Servis '+c.type);c.repair=8;return ok('Servis '+c.type+' dimulai · 8 dtk')}
 case 'kitchenExpand':{if((why=equipmentReason(s,a)))return fail(why);let r=next(s,a);if(!r.ok)return r
  let e=s.kitchen29.equipment.at(-1),c=pan(k,'panci',0);e.id=nextId(k,'burner');e.paid=base.kitchenPrices[s.kitchen.stations-1];k.cookware.push(c)
  return {...r,events:[bought(e.id,'burner',e.paid),bought(c.id,'panci',0)]}}}
 return next(s,a)}
const gasSnap=s=>new Map(s.kitchen34.gas.map(g=>[g.id,g.fuel]))
const emptied=(s,before)=>s.kitchen34.gas.filter(g=>before.get(g.id)>0&&!g.fuel).map(g=>({type:'gas.empty',entity:'business',payload:{id:g.id,fuelLeft:s.kitchen34.gas.reduce((x,y)=>x+y.fuel,0)}}))
const run=base.envelope((s,a,next)=>{let before=gasSnap(s),r=own(s,a,next),ev=r&&r.ok?emptied(s,before):[]
 return ev.length?{...r,events:[...(r.events||[]),...ev]}:r})
function action(s,a){migrate(s);return run(s,a)}
function tick(s,n=1){migrate(s)
 for(let i=0,m=Math.min(3600,Math.max(0,Math.floor(n)));i<m;i++){let k=s.kitchen34
  for(const c of k.cookware)if(c.repair&&!--c.repair)c.condition=100
  // Delegated purchasing (same policy as ingredient autoBuy): staff swap the lowest tank at <=25%.
  if(s.policy.autoBuy&&s.staff.length){let g=k.gas.reduce((x,y)=>y.fuel<x.fuel?y:x);if(g.fuel<=GAS_CAP/4&&s.cash>=GAS_REFILL){debit(s,GAS_REFILL,'Isi ulang LPG 3 kg');g.fuel=GAS_CAP}}
  let before=gasSnap(s);base.tick(s,1)
  for(const e of emptied(s,before))base.emit(s,e.type,e.entity,e.payload,{correlationId:'tick:'+s.t})}}
function valid(s){try{if(!base.valid(s))return false;if(!s.kitchen34)return true
 const k=s.kitchen34,int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi,burners=s.kitchen29.equipment
 const ids=[...burners.map(e=>e.id),...k.cookware.map(c=>c.id),...k.gas.map(g=>g.id)],pans=new Map(k.cookware.map(c=>[c.id,c])),cooking=s.orders.filter(o=>o.stage==='cooking')
 return k.version===1&&int(k.seq,0,1e9)&&int(k.playerSpan,1,4)&&ids.every(x=>typeof x==='string')&&new Set(ids).size===ids.length&&burners.every(e=>int(e.paid,0,1e7))
  &&k.cookware.every(c=>Object.hasOwn(TOOLS_SET,c.type)&&int(c.condition,0,100)&&int(c.uses,0,1e9)&&int(c.repair,0,8)&&int(c.paid,0,1e7))
  &&['panci','wajan'].every(t=>count(s,t)<=EQUIPMENT[t].max)&&k.gas.length>=1&&k.gas.length<=EQUIPMENT.gas.max&&k.gas.every(g=>int(g.fuel,0,GAS_CAP)&&int(g.paid,0,1e7))
  &&cooking.every(o=>{let c=pans.get(o.cookware);return c&&!c.repair&&(c.legacy||c.type===base.recipes[o.recipe].tool)})&&new Set(cooking.map(o=>o.cookware)).size===cooking.length
  &&s.orders.every(o=>o.stage==='cooking'||o.cookware==null)
 }catch{return false}}
const TOOLS_SET={panci:1,wajan:1}
const api={...base,create,migrate,action,tick,valid,equipmentReason,equipmentCatalog:EQUIPMENT,GAS_CAP,GAS_REFILL,PAN_REPAIR,COOK_SPAN:SPAN}
if(typeof module!=='undefined')module.exports=api
else root.JU=api
})(globalThis)
