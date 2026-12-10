// V34 soak: soak-v30 managed organic policy through kitchen-v34 (physical burners/cookware/LPG), plus equipment invariants.
// Policy: hire 1, all delegation on, wok recipes enabled with 1 wajan bought on day 0; day 2/5/10 buy a burner + cookware
// (day 2 panci + spare gas tank, day 5 wajan, day 10 panci); refill any tank <=25% at day start (staff autoBuy also refills).
// Usage: node tools/soak-v34.cjs [worlds=10] [days=30] [startSeed=1]
const J=require('../src/kitchen-v34'),a=require('node:assert/strict')
const worlds=Number(process.argv[2]||10),days=Number(process.argv[3]||30),seed0=Number(process.argv[4]||1)
function invariants(s,where){
 a(J.valid(s),where+' valid')
 a.equal(s.cash,s.initialCash+s.ledger.reduce((x,l)=>x+l.delta,0),where+' cash=initial+ledger')
 let d=s.kitchen29.dishes;a.equal(d.clean+d.dirty+s.kitchen.dining.length,d.total,where+' dish conservation')
 let ordered=new Set(s.orders.map(o=>o.npc));a.equal(ordered.size,s.orders.length,where+' one order per npc')
 a(!s.kitchen.dining.some(x=>ordered.has(x.npc)),where+' npc not both ordering and dining')
 let seats=[...s.orders,...s.kitchen.dining].map(o=>o.seat);a.equal(new Set(seats).size,seats.length,where+' unique seats')
 a(s.npcs.every(n=>n.budget>=0||n.debt!==undefined),where+' npc budget non-negative')
 let cooking=s.orders.filter(o=>o.stage==='cooking'),k=s.kitchen34
 a.equal(new Set(cooking.map(o=>o.station)).size,cooking.length,where+' burner reserved once')
 a.equal(new Set(cooking.map(o=>o.cookware)).size,cooking.length,where+' cookware reserved once')
 a(cooking.every(o=>{let c=k.cookware.find(c=>c.id===o.cookware);return c&&(c.legacy||c.type===J.recipes[o.recipe].tool)}),where+' cookware matches recipe')
 a(k.gas.every(g=>g.fuel>=0&&g.fuel<=J.GAS_CAP),where+' gas within [0,cap]')}
const results=[],t0=Date.now()
for(let seed=seed0;seed<seed0+worlds;seed++){let s=J.create('Adi',seed),act=(type,x={})=>J.action(s,{type,...x}),tickMs=[],blocked={},bought=[]
 a(act('hire').ok);for(let key of Object.keys(s.policy))a(act('policy',{key}).ok)
 for(let recipe of ['goreng','telur','miegoreng'])a(act('menuToggle',{recipe}).ok)
 const buy=(d,kind)=>{let r=act('buyEquipment',{kind});bought.push(d+':'+kind+':'+(r.ok?'ok':r.msg))}
 buy(0,'wajan')
 let cashByDay=[]
 for(let d=0;d<days;d++){
  if([2,5,10].includes(d)){buy(d,'burner');buy(d,{2:'panci',5:'wajan',10:'panci'}[d]);if(d===2)buy(d,'gas')}
  if(s.condition<40)act('job',{job:'repair'})
  s.kitchen29.equipment.forEach((e,slot)=>{if(e.condition<30)act('stationRepair',{slot})})
  s.kitchen34.cookware.forEach(c=>{if(c.condition<30)act('cookwareRepair',{id:c.id})})
  s.kitchen34.gas.forEach(g=>{if(!J.equipmentReason(s,{type:'gasRefill',id:g.id}))act('gasRefill',{id:g.id})})
  let t=performance.now();for(let i=0;i<288;i++){J.tick(s);if(i%24===0){invariants(s,`seed ${seed} day ${d} tick ${i}`)
   for(const o of s.orders.filter(o=>o.stage==='waiting')){let why=J.cookReason(s,o)||'ok';why=why.startsWith('Bahan kurang')?'Bahan kurang':why;blocked[why]=(blocked[why]||0)+1}}}
  tickMs.push((performance.now()-t)/288);invariants(JSON.parse(JSON.stringify(s)),`seed ${seed} day ${d} roundtrip`);cashByDay.push(s.cash)}
 let ev={};for(let e of s.bus.log)ev[e.type]=(ev[e.type]||0)+1
 tickMs.sort((x,y)=>x-y)
 let k=s.kitchen34,led=desc=>s.ledger.filter(l=>l.desc===desc)
 results.push({seed,days,served:s.served,missed:s.missed,waste:s.kitchen.waste,cash:s.cash,minCash:Math.min(...cashByDay),stations:s.kitchen.stations,
  cookware:k.cookware.map(c=>c.type).join(','),gasTanks:k.gas.length,gasRefills:led('Isi ulang LPG 3 kg').length,gasSpend:-led('Isi ulang LPG 3 kg').reduce((x,l)=>x+l.delta,0),
  equipmentBought:bought,waitingReasonSamples:blocked,washed:s.kitchen29.dishes.washed,eventSeq:s.bus.seq,lastWindowEventTypes:ev,tickMsP50:+tickMs[days>>1].toFixed(3),tickMsMax:+tickMs.at(-1).toFixed(3),valid:true})}
const dist=k=>{let v=results.map(r=>r[k]).sort((x,y)=>x-y);return {min:v[0],p50:v[v.length>>1],max:v.at(-1),mean:Math.round(v.reduce((x,y)=>x+y,0)/v.length)}}
console.log(JSON.stringify({scenario:'organic start, managed staff/policy/maintenance, wok recipes + equipment purchases, LPG refills; kitchen-v34 entrypoint',worlds,days,totalDays:worlds*days,wallMs:Date.now()-t0,
 distributions:{served:dist('served'),missed:dist('missed'),waste:dist('waste'),cash:dist('cash'),minCash:dist('minCash'),gasRefills:dist('gasRefills'),gasSpend:dist('gasSpend'),tickMsP50:dist('tickMsP50')},results},null,1))
