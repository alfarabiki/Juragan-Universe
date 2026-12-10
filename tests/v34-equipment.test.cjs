const test=require('node:test'),a=require('node:assert/strict'),J=require('../src/kitchen-v34'),V29=require('../src/kitchen-v29'),V30=require('../src/core-v30')
const clone=x=>JSON.parse(JSON.stringify(x))
// Seat n NPCs at the warung with waiting orders (same fixture style as v30 tests).
function seated(s,recipes,from=0){recipes.forEach((recipe,j)=>{let i=from+j,p=s.npcs[i];p.journey.place='warung';p.journey.target=null;p.journey.path=null;p.journey.until=999999;p.budget=100000;p.hunger=80
 s.orders.push({id:s.nextOrder++,npc:p.id,recipe,price:s.price[recipe],stage:'waiting',work:0,age:0,limit:200,seat:i,station:null})});return s}
const stock=s=>{for(const k of Object.keys(s.stock)){s.stock[k]=50;s.lots[k]=[{q:50,expires:s.t+100000}]}}
const rich=s=>{s.capacity=8;s.cash+=5000000;s.initialCash+=5000000;stock(s);return s}
const cashOk=s=>s.cash===s.initialCash+s.ledger.reduce((x,l)=>x+l.delta,0)
const waiting=s=>s.orders.filter(o=>o.stage==='waiting')
const cookAll=s=>{let n=0;for(const o of waiting(s))if(!J.cookReason(s,o)){a.equal(J.action(s,{type:'cook',id:o.id}).ok,true);n++}return n}

test('V34 lots fixture matches engine shape',()=>{let s=J.create('Adi',42);a.ok(Array.isArray(s.lots.beras));stock(s);a.ok(J.valid(s))})

test('V34 migration: V29 and V30 saves keep station count, cooking orders, cash and capacity',()=>{
 for(const M of [V29,V30]){let old=M.create('Adi',42);rich(old)
  for(let i=0;i<3;i++)a.equal(M.action(old,{type:'kitchenExpand'}).ok,true)
  seated(old,['goreng','mie','kopi','nasi','telur']);old.kitchen29.menu.goreng=old.kitchen29.menu.telur=true
  for(const o of [...old.orders])M.action(old,{type:'cook',id:o.id})
  let cooking=old.orders.filter(o=>o.stage==='cooking').length;a.equal(cooking,4)
  let save=clone(old),cash=save.cash,ledger=save.ledger.length,s=J.migrate(save)
  a.ok(J.valid(s));a.equal(s.cash,cash);a.equal(s.ledger.length,ledger);a.equal(s.kitchen.stations,4);a.equal(s.kitchen29.equipment.length,4)
  a.equal(s.kitchen34.cookware.length,4);a.ok(s.kitchen34.cookware.every(c=>c.type==='panci'&&c.legacy&&c.paid===0))
  a.equal(s.kitchen34.gas.length,1);a.equal(s.kitchen34.playerSpan,4)
  a.deepEqual(s.orders.filter(o=>o.stage==='cooking').map(o=>o.cookware).sort(),s.kitchen34.cookware.map(c=>c.id).sort())
  // Finish cooking; with no staff, all 4 legacy burners are still usable in parallel, wok recipes included.
  for(let i=0;i<6;i++)J.tick(s,1);for(const o of s.orders.filter(o=>o.stage==='ready'))J.action(s,{type:'serve',id:o.id})
  seated(s,[]);let fresh=s.orders.filter(o=>o.stage==='waiting').length
  a.equal(J.valid(s),true);a.ok(fresh>=1);a.equal(cookAll(s),Math.min(4,fresh));a.ok(J.valid(s))
  a.equal(J.migrate(clone(s)).kitchen34.seq,s.kitchen34.seq,'migration idempotent')}})

test('V34 new game: 1 burner + 1 panci + 1 full tank, no gift; wok recipe needs a wajan',()=>{let s=rich(J.create('Adi',42))
 a.equal(s.kitchen34.playerSpan,2);a.equal(s.kitchen34.cookware.length,1);a.equal(s.kitchen34.cookware[0].legacy,undefined)
 seated(s,['goreng']);let o=s.orders[0];a.equal(J.cookReason(s,o),'Belum punya wajan — beli di dapur')
 let r=J.action(s,{type:'cook',id:o.id});a.equal(r.ok,false);a.equal(r.msg,J.cookReason(s,o))
 a.equal(J.action(s,{type:'buyEquipment',kind:'wajan'}).ok,true);a.equal(J.cookReason(s,o),null)
 a.equal(J.action(s,{type:'cook',id:o.id}).ok,true);a.equal(s.kitchen34.cookware.find(c=>c.id===o.cookware).type,'wajan');a.ok(J.valid(s))})

// capacity = min(burners, matching cookware, cook hands, gas): table-driven, each row names the binding reason.
const CASES=[
 {name:'burners bind',burner:1,panci:3,staff:2,recipes:['nasi','mie','kopi'],cooked:1,reason:'Semua kompor terpakai'},
 {name:'cookware binds',burner:4,panci:2,staff:2,recipes:['nasi','mie','kopi'],cooked:2,reason:'Panci sedang dipakai'},
 {name:'wok binds',burner:4,panci:3,wajan:1,staff:2,recipes:['goreng','telur','nasi'],cooked:2,reason:'Wajan sedang dipakai'},
 {name:'cooks bind',burner:4,panci:4,staff:0,recipes:['nasi','mie','kopi','nasi'],cooked:2,reason:'Tidak ada juru masak'},
 {name:'tired staff do not count',burner:4,panci:4,staff:1,tired:true,recipes:['nasi','mie','kopi'],cooked:2,reason:'Tidak ada juru masak'},
 {name:'one staff adds two burners',burner:4,panci:4,staff:1,recipes:['nasi','mie','kopi','nasi','mie'],cooked:4,reason:'Semua kompor terpakai'},
 {name:'gas binds',burner:4,panci:4,staff:2,fuel:8,recipes:['nasi','mie','kopi'],cooked:2,reason:'Gas tidak cukup — beli isi ulang'},
 {name:'gas empty',burner:2,panci:2,staff:0,fuel:0,recipes:['kopi'],cooked:0,reason:'Gas habis — beli isi ulang'}]
for(const c of CASES)test('V34 capacity: '+c.name,()=>{let s=rich(J.create('Adi',42))
 for(const kind of ['burner','panci','wajan'])while((kind==='burner'?s.kitchen.stations:s.kitchen34.cookware.filter(x=>x.type===kind).length)<(c[kind]||0))a.equal(J.action(s,{type:'buyEquipment',kind}).ok,true)
 for(let i=0;i<c.staff;i++)a.equal(J.action(s,{type:'hire'}).ok,true)
 if(c.tired)s.staff.forEach(x=>x.stamina=10)
 if(c.fuel!==undefined)s.kitchen34.gas[0].fuel=c.fuel
 seated(s,c.recipes);s.kitchen29.menu.goreng=s.kitchen29.menu.telur=true
 a.equal(cookAll(s),c.cooked)
 let left=waiting(s)[0];a.equal(J.cookReason(s,left),c.reason)
 let snap=clone(s),r=J.action(s,{type:'cook',id:left.id});a.equal(r.ok,false);a.equal(r.msg,c.reason)
 delete s.bus;delete snap.bus;a.deepEqual(s,snap,'rejected cook has zero side effect')})

test('V34 gas: consumed per work unit at cook start, empty blocks, refill and spare',()=>{let s=rich(J.create('Adi',42)),g=s.kitchen34.gas[0]
 J.action(s,{type:'buyEquipment',kind:'burner'});J.action(s,{type:'buyEquipment',kind:'panci'});seated(s,['mie']);let o=s.orders[0],work=J.recipes.mie.work
 a.equal(J.action(s,{type:'cook',id:o.id}).ok,true);a.equal(g.fuel,J.GAS_CAP-work)
 g.fuel=0;seated(s,['mie'],1);let x=s.orders.at(-1)
 a.equal(J.cookReason(s,x),'Gas habis — beli isi ulang')
 // refill rule and charge
 let cash=s.cash,r=J.action(s,{type:'gasRefill',id:g.id});a.equal(r.ok,true);a.equal(g.fuel,J.GAS_CAP);a.equal(s.cash,cash-J.GAS_REFILL)
 let again=J.action(s,{type:'gasRefill',id:g.id});a.equal(again.ok,false);a.equal(again.msg,'Masih berisi — tukar saat ≤25%');a.equal(s.cash,cash-J.GAS_REFILL)
 // spare tank is drawn after the first one runs dry; gas.empty fires once for the drained tank
 a.equal(J.action(s,{type:'buyEquipment',kind:'gas'}).ok,true);g.fuel=2
 a.equal(J.action(s,{type:'cook',id:x.id}).ok,true);a.equal(g.fuel,0);a.equal(s.kitchen34.gas[1].fuel,J.GAS_CAP-(work-2))
 let ev=s.bus.log.filter(e=>e.type==='gas.empty');a.equal(ev.length,1);a.equal(ev[0].payload.id,g.id)
 a.equal(ev[0].causationId,s.bus.log.filter(e=>e.type==='command.accepted').at(-1).eventId);a.ok(J.valid(s))})

test('V34 purchases: ledgered once, max rejects with zero side effect, duplicate requestId never double charges',()=>{let s=rich(J.create('Adi',42))
 for(const [kind,e] of Object.entries(J.equipmentCatalog)){
  while(true){let before=clone(s),r=J.action(s,{type:'buyEquipment',kind})
   if(!r.ok){a.equal(r.msg,e.name+' sudah maksimal ('+e.max+')');a.equal(r.msg,J.equipmentReason(s,{type:'buyEquipment',kind}))
    let after=clone(s);delete after.bus;delete before.bus;a.deepEqual(after,before);break}
   a.equal(s.cash,before.cash-e.price);a.equal(s.ledger.length,before.ledger.length+1)
   a.equal(s.bus.log.filter(x=>x.type==='equipment.bought').at(-1).payload.price,e.price)}}
 let poor=J.create('Adi',42);poor.cash=0;poor.initialCash=0;poor.ledger=[];poor.bus.seen.ledger=0
 a.equal(J.action(poor,{type:'buyEquipment',kind:'panci'}).msg,'Uang belum cukup');a.equal(poor.cash,0)
 let t=rich(J.create('Adi',42)),c0=t.cash
 let r1=J.action(t,{type:'buyEquipment',kind:'wajan',requestId:'buy-1'}),r2=J.action(t,{type:'buyEquipment',kind:'wajan',requestId:'buy-1'})
 a.equal(r1.ok,true);a.equal(r2.duplicate,true);a.equal(t.cash,c0-J.equipmentCatalog.wajan.price);a.equal(t.kitchen34.cookware.filter(c=>c.type==='wajan').length,1)
 for(const x of [s,poor,t]){a.ok(J.valid(x));a.ok(cashOk(x))}})

test('V34 sell: only idle, 50% of paid, starter gear not sellable, last burner/tank kept, cooking index remapped',()=>{let s=rich(J.create('Adi',42))
 a.equal(J.action(s,{type:'sellEquipment',id:s.kitchen29.equipment[0].id}).msg,'Sisakan satu kompor')
 a.equal(J.action(s,{type:'buyEquipment',kind:'burner'}).ok,true);a.equal(J.action(s,{type:'buyEquipment',kind:'burner'}).ok,true);a.equal(J.action(s,{type:'buyEquipment',kind:'panci'}).ok,true)
 a.equal(J.action(s,{type:'sellEquipment',id:s.kitchen29.equipment[0].id}).msg,'Peralatan bawaan tidak dijual')
 seated(s,['nasi','mie']);stock(s);a.equal(cookAll(s),2)
 let busyBurner=s.kitchen29.equipment[1],busy=J.action(s,{type:'sellEquipment',id:busyBurner.id});a.equal(busy.ok,false);a.equal(busy.msg,'Sedang dipakai')
 let usedPan=s.orders[0].cookware;a.equal(J.action(s,{type:'sellEquipment',id:usedPan}).msg,'Sedang dipakai')
 // idle burner index 2 can be sold while index 1 is cooking.
 let idle=s.kitchen29.equipment[2],cash=s.cash,r=J.action(s,{type:'sellEquipment',id:idle.id})
 a.equal(r.ok,true);a.equal(s.cash,cash+J.equipmentCatalog.burner.price/2);a.equal(s.kitchen.stations,2);a.ok(J.valid(s))
 let again=J.action(s,{type:'sellEquipment',id:idle.id});a.equal(again.msg,'Peralatan tidak ditemukan');a.equal(s.cash,cash+J.equipmentCatalog.burner.price/2)
 a.equal(J.action(s,{type:'sellEquipment',id:s.kitchen34.gas[0].id}).msg,'Sisakan satu tabung gas')
 // remap: buy 2 burners, cook on index 3, sell index 2 -> order moves to station 2
 for(let i=0;i<5;i++)J.tick(s,1);a.equal(s.orders.filter(o=>o.stage==='cooking').length,0);for(const o of s.orders.filter(o=>o.stage==='ready'))J.action(s,{type:'serve',id:o.id})
 J.action(s,{type:'buyEquipment',kind:'burner'});J.action(s,{type:'buyEquipment',kind:'burner'});J.action(s,{type:'buyEquipment',kind:'panci'});J.action(s,{type:'hire'})
 a.equal(s.orders.length,0);seated(s,['kopi'],5)
 for(let i=0;i<3;i++)s.kitchen29.equipment[i].repair=3
 a.equal(J.action(s,{type:'cook',id:s.orders[0].id}).ok,true);a.equal(s.orders[0].station,3)
 for(let i=0;i<3;i++)s.kitchen29.equipment[i].repair=0
 a.equal(J.action(s,{type:'sellEquipment',id:s.kitchen29.equipment[2].id}).ok,true);a.equal(s.orders[0].station,2);a.ok(J.valid(s));a.ok(cashOk(s))})

test('V34 cookware wear and repair: broken pan blocks with reason, repair restores, global repair job resets',()=>{let s=rich(J.create('Adi',42)),c=s.kitchen34.cookware[0]
 c.condition=10;seated(s,['nasi']);let o=s.orders[0];a.equal(J.cookReason(s,o),'Panci rusak atau diservis')
 let r=J.action(s,{type:'cookwareRepair',id:c.id});a.equal(r.ok,true);a.equal(c.repair,8);a.equal(J.action(s,{type:'cookwareRepair',id:c.id}).msg,'Sedang diservis')
 J.tick(s,8);a.equal(c.condition,100);a.equal(c.repair,0);a.equal(J.cookReason(s,o),null)
 a.equal(J.action(s,{type:'cookwareRepair',id:c.id}).msg,'Masih prima')
 a.equal(J.action(s,{type:'cook',id:o.id}).ok,true);a.equal(c.uses,1);a.equal(c.condition,99)
 c.condition=40;J.action(s,{type:'job',job:'repair'});J.tick(s,200);a.equal(c.condition,100);a.ok(J.valid(s))})

test('V34 events: equipment.bought/sold caused by command; catalog has new types',()=>{let s=rich(J.create('Adi',42))
 for(const t of ['equipment.bought','equipment.sold','gas.empty'])a.ok(J.eventCatalog[t],t)
 J.action(s,{type:'buyEquipment',kind:'panci'});let cmd=s.bus.log.filter(e=>e.type==='command.accepted').at(-1)
 let b=s.bus.log.find(e=>e.type==='equipment.bought');a.equal(b.causationId,cmd.eventId)
 J.action(s,{type:'sellEquipment',id:b.payload.id});let sold=s.bus.log.find(e=>e.type==='equipment.sold')
 a.equal(sold.payload.refund,J.equipmentCatalog.panci.price/2);a.ok(s.bus.log.some(e=>e.type==='ledger.posted'&&e.payload.delta===sold.payload.refund))})

test('V34 old entrypoints unaffected: kitchen-v29 state has no kitchen34 and no tool requirement',()=>{let s=V29.create('Adi',42);a.equal(s.kitchen34,undefined)
 seated(s,['goreng']);stock(s);s.kitchen29.menu.goreng=true;a.equal(V29.cookReason(s,s.orders[0]),null)})

// Seeded fuzz: random UI-like actions and ticks; invariants after every step.
function rng(seed){let x=seed>>>0||1;return ()=>((x^=x<<13,x^=x>>>17,x^=x<<5)>>>0)/4294967296}
test('V34 seeded fuzz: valid, cash reconciles, no double reservation, gas never negative, reasons agree with actions',()=>{
 for(let seed=1;seed<=12;seed++){let s=J.create('Adi',seed),R=rng(seed),pick=xs=>xs[Math.floor(R()*xs.length)]
  if(seed%2)J.action(s,{type:'hire'});for(const recipe of ['goreng','telur','miegoreng'])J.action(s,{type:'menuToggle',recipe})
  for(let step=0;step<700;step++){let ids=[...s.kitchen29.equipment.map(e=>e.id),...s.kitchen34.cookware.map(c=>c.id),...s.kitchen34.gas.map(g=>g.id),'zz']
   let act=pick([{type:'buyEquipment',kind:pick(['burner','panci','wajan','gas','zz'])},{type:'sellEquipment',id:pick(ids)},{type:'gasRefill',id:pick(ids)},{type:'cookwareRepair',id:pick(ids)},
    {type:'buy',item:pick(Object.keys(J.items)),qty:5},{type:'kitchenExpand'},{type:'stationRepair',slot:Math.floor(R()*4)},{type:'washDishes'},null,null,null])
   if(act){let why=act.type in {buyEquipment:1,sellEquipment:1,gasRefill:1,cookwareRepair:1}?J.equipmentReason(s,act):undefined,cash=s.cash,r=J.action(s,act)
    if(why!==undefined){a.equal(r.ok,!why,JSON.stringify(act)+' '+r.msg);if(why)a.equal(r.msg,why);else if(act.type!=='sellEquipment')a.ok(s.cash<cash)}}
   let o=pick(s.orders.filter(o=>o.stage==='waiting')||[]);if(o){let why=J.cookReason(s,o),r=J.action(s,{type:'cook',id:o.id});a.equal(r.ok,!why);if(why)a.equal(r.msg,why)}
   let rd=s.orders.find(o=>o.stage==='ready');if(rd){let why=J.serveReason(s,rd),r=J.action(s,{type:'serve',id:rd.id});a.equal(r.ok,!why)}
   J.tick(s,1+Math.floor(R()*6))
   a.ok(J.valid(s),'seed '+seed+' step '+step);a.ok(cashOk(s),'cash seed '+seed)
   let cooking=s.orders.filter(o=>o.stage==='cooking');a.equal(new Set(cooking.map(o=>o.cookware)).size,cooking.length);a.equal(new Set(cooking.map(o=>o.station)).size,cooking.length)
   a.ok(s.kitchen34.gas.every(g=>g.fuel>=0))}}})
