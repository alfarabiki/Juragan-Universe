// V30 soak: same managed organic policy as soak-v29, run through core-v30 (event + idempotency layer),
// plus always-on invariants and per-world distributions. Usage: node tools/soak-v30.cjs [worlds=10] [days=30] [startSeed=1]
const J=require('../src/core-v30'),a=require('node:assert/strict')
const worlds=Number(process.argv[2]||10),days=Number(process.argv[3]||30),seed0=Number(process.argv[4]||1)
function invariants(s,where){
 a(J.valid(s),where+' valid')
 a.equal(s.cash,s.initialCash+s.ledger.reduce((x,l)=>x+l.delta,0),where+' cash=initial+ledger')
 let d=s.kitchen29.dishes;a.equal(d.clean+d.dirty+s.kitchen.dining.length,d.total,where+' dish conservation')
 let ordered=new Set(s.orders.map(o=>o.npc));a.equal(ordered.size,s.orders.length,where+' one order per npc')
 a(!s.kitchen.dining.some(x=>ordered.has(x.npc)),where+' npc not both ordering and dining')
 let seats=[...s.orders,...s.kitchen.dining].map(o=>o.seat);a.equal(new Set(seats).size,seats.length,where+' unique seats')
 a(s.npcs.every(n=>n.budget>=0||n.debt!==undefined),where+' npc budget non-negative')}
const results=[],t0=Date.now()
for(let seed=seed0;seed<seed0+worlds;seed++){let s=J.create('Adi',seed),act=(type,x={})=>J.action(s,{type,...x}),tickMs=[]
 a(act('hire').ok);for(let key of Object.keys(s.policy))a(act('policy',{key}).ok)
 for(let recipe of ['goreng','telur','miegoreng'])a(act('menuToggle',{recipe}).ok)
 let cashByDay=[]
 for(let d=0;d<days;d++){if([2,5,10].includes(d))act('kitchenExpand');if(s.condition<40)act('job',{job:'repair'})
  s.kitchen29.equipment.forEach((e,slot)=>{if(e.condition<30)act('stationRepair',{slot})})
  let t=performance.now();for(let i=0;i<288;i++){J.tick(s);if(i%24===0)invariants(s,`seed ${seed} day ${d} tick ${i}`)}
  tickMs.push((performance.now()-t)/288);invariants(JSON.parse(JSON.stringify(s)),`seed ${seed} day ${d} roundtrip`);cashByDay.push(s.cash)}
 let ev={};for(let e of s.bus.log)ev[e.type]=(ev[e.type]||0)+1
 tickMs.sort((x,y)=>x-y)
 results.push({seed,days,served:s.served,missed:s.missed,waste:s.kitchen.waste,cash:s.cash,minCash:Math.min(...cashByDay),stations:s.kitchen.stations,
  washed:s.kitchen29.dishes.washed,eventSeq:s.bus.seq,lastWindowEventTypes:ev,tickMsP50:+tickMs[days>>1].toFixed(3),tickMsMax:+tickMs.at(-1).toFixed(3),valid:true})}
const dist=k=>{let v=results.map(r=>r[k]).sort((x,y)=>x-y);return {min:v[0],p50:v[v.length>>1],max:v.at(-1),mean:Math.round(v.reduce((x,y)=>x+y,0)/v.length)}}
console.log(JSON.stringify({scenario:'organic start, managed staff/policy/maintenance, new recipes enabled; core-v30 entrypoint',worlds,days,totalDays:worlds*days,wallMs:Date.now()-t0,
 distributions:{served:dist('served'),missed:dist('missed'),waste:dist('waste'),cash:dist('cash'),minCash:dist('minCash'),tickMsP50:dist('tickMsP50')},results},null,1))
