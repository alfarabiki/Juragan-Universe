const test=require('node:test'),a=require('node:assert/strict'),J=require('../src/core-v30')
const seated=(s,n=2)=>{for(let i=0;i<n;i++){let p=s.npcs[i];p.journey.place='warung';p.journey.target=null;p.journey.path=null;p.journey.until=999999;p.budget=100000;p.hunger=80
 s.orders.push({id:s.nextOrder++,npc:p.id,recipe:'nasi',price:12000,stage:'waiting',work:0,age:0,limit:60,seat:i,station:null})}}
const types=s=>s.bus.log.map(e=>e.type)

test('V30 events: every ledger posting is an event caused by its command',()=>{let s=J.create('Adi',42),r=J.action(s,{type:'buy',item:'beras',qty:5})
 a.equal(r.ok,true,r.msg)
 let cmd=s.bus.log.find(e=>e.type==='command.accepted'),led=s.bus.log.filter(e=>e.type==='ledger.posted')
 a.ok(cmd&&led.length>=1);a.ok(led.every(e=>e.causationId===cmd.eventId&&e.correlationId===cmd.eventId))
 a.equal(led.at(-1).payload.cash,s.cash);a.ok(J.valid(s))})

test('V30 events: order lifecycle placed->cooking->ready->served with unique monotonic ids',()=>{let s=J.create('Adi',42);seated(s,1)
 J.tick(s,0);a.equal(J.action(s,{type:'cook',id:1}).ok,true)
 for(let i=0;i<10&&s.orders[0]?.stage!=='ready';i++)J.tick(s,1)
 a.equal(J.action(s,{type:'serve',id:1}).ok,true)
 let ev=s.bus.log.filter(e=>e.type.startsWith('order.')&&e.payload.order===1).map(e=>e.type+(e.payload.to?':'+e.payload.to:''))
 a.deepEqual(ev,['order.stage:cooking','order.stage:ready','order.served'])
 let ids=s.bus.log.map(e=>+e.eventId.slice(2));a.ok(ids.every((x,i)=>!i||x>ids[i-1]));a.ok(J.valid(s))})

test('V30 idempotency: duplicate requestId never charges or serves twice',()=>{let s=J.create('Adi',42),cash0=s.cash
 let r1=J.action(s,{type:'buy',item:'telur',qty:5,requestId:'req-1'}),cash1=s.cash,led=s.ledger.length
 let r2=J.action(s,{type:'buy',item:'telur',qty:5,requestId:'req-1'})
 a.equal(r1.ok,true);a.equal(r2.duplicate,true);a.equal(s.cash,cash1);a.equal(s.ledger.length,led);a.ok(cash1<cash0)
 a.ok(types(s).includes('command.duplicate'));a.ok(J.valid(s))})

test('V30 rejected command records reason and no ledger event',()=>{let s=J.create('Adi',42),n=s.ledger.length
 let r=J.action(s,{type:'serve',id:999});a.equal(r.ok,false)
 a.equal(s.bus.log.at(-1).type,'command.rejected');a.equal(s.bus.log.at(-1).payload.msg,r.msg);a.equal(s.ledger.length,n)})

test('V30 events deterministic for same seed and bounded over 30 days',()=>{let run=()=>{let s=J.create('Adi',7);s.cash=s.initialCash=500000;s.ledger=[];s.bus.seen.ledger=0;for(let d=0;d<30;d++)J.tick(s,288);return s}
 let x=run(),y=run();a.deepEqual(x.bus,y.bus);a.ok(x.bus.log.length<=600);a.ok(J.valid(x))
 a.equal(x.bus.log.filter(e=>e.type==='day.started').at(-1).payload.day,x.day)})

test('V30 migrates V29 save without replaying old ledger',()=>{let old=require('../src/kitchen-v29').create('Adi',42);old.cash+=0;old=JSON.parse(JSON.stringify(old))
 let n=old.ledger.length,s=J.migrate(old);a.equal(s.bus.seen.ledger,n);a.equal(s.bus.log.length,0);a.ok(J.valid(s))})
