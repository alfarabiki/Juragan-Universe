const {test}=require('node:test'),a=require('node:assert/strict'),J=require('../src/kitchen-v29');
function fixture(seed=42,count=4){let s=J.create('Adi',seed);for(let i=0;i<count;i++){let n=s.npcs[i];n.journey.place='warung';n.journey.target=null;n.journey.path=null;n.journey.until=999999;n.budget=100000;n.hunger=80;if(i<4)s.orders.push({id:s.nextOrder++,npc:n.id,recipe:['nasi','mie','kopi','nasi'][i],price:[12000,16000,8000,12000][i],stage:'waiting',work:0,age:0,limit:60,seat:i,station:null});}return s;}
const act=(s,type,p={})=>J.action(s,{type,...p}),order=(s,id)=>s.orders.find(o=>o.id===id),snap=s=>JSON.stringify(s);
const dishesOk=s=>{let d=s.kitchen29.dishes;return d.clean+d.dirty+s.kitchen.dining.length===d.total;};
// Rejected action must leave state byte-identical (history only grows on success).
const rejected=(s,type,p,msg)=>{let b=snap(s),r=act(s,type,p);a(!r.ok,type+' should fail');if(msg)a.equal(r.msg,msg);a.equal(snap(s),b,type+' changed state on failure');return r;};
const ready=(s,id)=>{a(act(s,'cook',{id}).ok);J.tick(s,J.recipes[order(s,id).recipe].work);a.equal(order(s,id).stage,'ready');};

test('V30 serve() fails iff serveReason() is set, with the same message, for every order state',()=>{
  let s=fixture(),check=(o,credit,label)=>{let why=J.serveReason(s,o,credit),id=o?o.id:999,b=snap(s),r=act(s,'serve',{id,credit});
    a.equal(r.ok,!why,label);if(why){a.equal(r.msg,why,label);a.equal(snap(s),b,label);}return r;};
  check(order(s,1),false,'waiting');check(undefined,false,'unknown id');
  a(act(s,'cook',{id:1}).ok);check(order(s,1),false,'cooking');
  J.tick(s,3);let d=s.kitchen29.dishes,clean=d.clean;d.clean=0;d.dirty+=clean;check(order(s,1),false,'no plate');check(order(s,1),true,'no plate credit');
  a(act(s,'washDishes').ok);s.npcs[0].budget=100;check(order(s,1),false,'broke');
  s.npcs[0].credit=35000;s.debts+=35000;check(order(s,1),true,'credit limit');
  s.npcs[0].credit=0;s.debts-=35000;a(check(order(s,1),true,'credit ok').ok);
  check(undefined,false,'after serve');a(J.valid(s));
});

test('V30 cook() fails iff cookReason() is set, with the same message',()=>{
  let s=fixture(),check=(o,label)=>{let why=J.cookReason(s,o),b=snap(s),r=act(s,'cook',{id:o?o.id:999});a.equal(r.ok,!why,label);if(why){a.equal(r.msg,why,label);a.equal(snap(s),b,label);}};
  check(undefined,'unknown');s.business.warung.open=false;check(order(s,1),'closed');s.business.warung.open=true;
  s.kitchen29.equipment[0].condition=10;check(order(s,1),'worn station');s.kitchen29.equipment[0].condition=100;
  check(order(s,1),'ok');check(order(s,1),'cooking');check(order(s,2),'busy');J.tick(s,3);check(order(s,1),'ready');a(J.valid(s));
});

test('V30 finished, expired or unknown order is reported as unavailable, not "not ready yet"',()=>{
  let s=fixture();ready(s,1);a(act(s,'serve',{id:1}).ok);
  a.equal(J.serveReason(s,order(s,1)),'Pesanan tidak tersedia');rejected(s,'serve',{id:1},'Pesanan tidak tersedia');
  order(s,2).limit=0;J.tick(s);a(!order(s,2));rejected(s,'serve',{id:2},'Pesanan tidak tersedia');rejected(s,'cook',{id:2},'Pesanan tidak tersedia');
  rejected(s,'serve',{id:12345},'Pesanan tidak tersedia');
  let o=order(s,3);a.equal(J.serveReason(s,o),'Masakan belum siap');rejected(s,'serve',{id:3},'Masakan belum siap');a(J.valid(s));
});

test('V30 serve with missing customer fails cleanly instead of throwing',()=>{
  let s=fixture();ready(s,1);order(s,1).npc=9999;a.equal(J.serveReason(s,order(s,1)),'Pelanggan tidak ditemukan');
  let b=snap(s),r=act(s,'serve',{id:1});a(!r.ok);a.equal(r.msg,'Pelanggan tidak ditemukan');a.equal(snap(s),b);
});

test('V30 duplicate cook/serve/cancel of the same id are zero-side-effect rejections',()=>{
  let s=fixture();a(act(s,'cook',{id:1}).ok);rejected(s,'cook',{id:1});rejected(s,'serve',{id:1});
  J.tick(s,3);rejected(s,'cook',{id:1});a(act(s,'serve',{id:1}).ok);rejected(s,'serve',{id:1});rejected(s,'serve',{id:1,credit:true});rejected(s,'kitchenCancel',{id:1});rejected(s,'cook',{id:1});
  a(act(s,'kitchenCancel',{id:2}).ok);rejected(s,'kitchenCancel',{id:2});rejected(s,'cook',{id:2});rejected(s,'serve',{id:2});
  a.equal(s.kitchen29.history.filter(h=>h.kind==='serve').length,1);a.equal(s.kitchen29.history.filter(h=>h.kind==='kitchenCancel').length,1);a(J.valid(s));
});

test('V30 no clean plates: ready order holds with clear reason, recovers after wash, plates conserved',()=>{
  let s=fixture(),d=s.kitchen29.dishes;ready(s,1);ready(s,3);d.dirty+=d.clean;d.clean=0;a(dishesOk(s));
  let cash=s.cash;a.equal(J.serveReason(s,order(s,1)),'Piring bersih habis');rejected(s,'serve',{id:1},'Piring bersih habis');rejected(s,'serve',{id:1,credit:true},'Piring bersih habis');
  a(act(s,'washDishes').ok);a.equal(s.cash,cash-2000);a(dishesOk(s));a.equal(J.serveReason(s,order(s,1)),null);a(act(s,'serve',{id:1}).ok);a(act(s,'serve',{id:3}).ok);
  a.equal(d.clean,d.total-2);a(dishesOk(s));J.tick(s,6);a.equal(s.kitchen.dining.length,0);a.equal(d.dirty,2);a(dishesOk(s));
  let t=JSON.parse(snap(s));a(J.valid(t));a(dishesOk(t));a(J.valid(s));
});

test('V30 customer who can no longer pay is never served free; order expires once, seat freed, waste counted',()=>{
  let s=fixture(),n=s.npcs[0];ready(s,1);n.budget=1000;let cash=s.cash,stock=snap(s.stock),waste=s.kitchen.waste,missed=s.missed,budget=n.budget,served=s.served;
  rejected(s,'serve',{id:1},'Saldo pelanggan kurang');
  for(let i=0;i<70&&order(s,1);i++){J.tick(s);a(J.valid(s));}
  a(!order(s,1),'unpaid ready order must expire');a.equal(s.kitchen.waste,waste+1);a.equal(s.missed>=missed+1,true);a.equal(s.served,served);
  a.equal(s.cash,cash);a.equal(n.budget,budget);a.equal(n.credit,0);a.deepEqual(JSON.parse(snap(s.stock)),JSON.parse(stock));
  a(!s.kitchen.dining.some(x=>x.npc===n.id));a(![...s.orders,...s.kitchen.dining].some(x=>x.seat===0&&x.npc===n.id));
  rejected(s,'kitchenCancel',{id:1});rejected(s,'serve',{id:1,credit:true});a.equal(s.kitchen.waste,waste+1);
  let k=s.kitchen;a.equal(k.started,k.completed+k.waste+s.orders.filter(o=>o.stage!=='waiting').length);
});

test('V30 cancel waiting/cooking/ready frees seat and station, no refund or cash change, NPC can re-order',()=>{
  let s=fixture();a(act(s,'kitchenExpand').ok);ready(s,1);a(act(s,'cook',{id:2}).ok);
  let cash=s.cash,stock=snap(s.stock),k=s.kitchen,w=k.waste;
  for(let id of [3,2,1]){let o=order(s,id),stage=o.stage;a(act(s,'kitchenCancel',{id}).ok);a(!order(s,id));a.equal(k.waste,w+=stage==='waiting'?0:1);a.equal(s.cash,cash);a.equal(snap(s.stock),stock);a(J.valid(s));}
  a(!s.orders.some(o=>o.stage==='cooking'));a.equal(J.cookReason(s,order(s,4)),null);a(act(s,'cook',{id:4}).ok);a.equal(order(s,4).station,0);
  a.equal(s.orders.length,1);a.equal(s.cash,cash);
  let again=false;for(let i=0;i<300&&!again;i++){J.tick(s);again=s.orders.some(o=>o.npc===s.npcs[0].id&&o.id>4);a(J.valid(s));}
  a(again,'cancelled customer orders again later');let mine=s.orders.find(o=>o.npc===s.npcs[0].id);a.equal(mine.stage,'waiting');a.equal(mine.station,null);
});

test('V30 JSON save/load and V23 migration keep in-flight service and plate conservation',()=>{
  let s=fixture();ready(s,1);a(act(s,'serve',{id:1}).ok);ready(s,3);J.tick(s);
  let t=JSON.parse(snap(s));a(J.valid(t));a(dishesOk(t));a(act(t,'serve',{id:3}).ok);a(dishesOk(t));J.tick(t,8);a(dishesOk(t));a(act(t,'washDishes').ok);a.equal(t.kitchen29.dishes.dirty,0);a(dishesOk(t));a(J.valid(t));
  let old=JSON.parse(snap(s));delete old.kitchen29;J.migrate(old);a(J.valid(old));a(dishesOk(old));a.equal(old.kitchen29.dishes.clean,old.kitchen29.dishes.total-old.kitchen.dining.length);
  a(act(old,'serve',{id:3}).ok);a(dishesOk(old));a(J.valid(old));
});

test('V30 seeded fuzz: random service actions keep ledger, plates, seats and reasons consistent',()=>{
  const lcg=x=>()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  let totals={cook:0,serve:0,cancel:0};
  for(let seed=1;seed<=6;seed++){
    let r=lcg(seed*7919),s=fixture(seed,6),pick=xs=>xs[Math.floor(r()*xs.length)];if(seed%2)a(act(s,'hire').ok);
    for(let step=0;step<300;step++){
      let ids=[...s.orders.map(o=>o.id),s.nextOrder,0],k=Math.floor(r()*16),p;
      if(k<3)p={type:'cook',id:pick(ids)};else if(k<6)p={type:'serve',id:pick(ids),credit:r()<.2};else if(k<7)p={type:'kitchenCancel',id:pick(ids)};
      else if(k<8)p={type:'washDishes'};else if(k<9)p={type:'buyDishes'};else if(k<11)p={type:'buy',item:pick(Object.keys(J.items)),qty:1+Math.floor(r()*5)};
      else if(k<12){let n=pick(s.npcs);n.budget=Math.floor(n.budget*r());}
      else J.tick(s,1+Math.floor(r()*6));
      if(p){let o=order(s,p.id),why=p.type==='cook'?J.cookReason(s,o):p.type==='serve'?J.serveReason(s,o,!!p.credit):undefined,b=why===undefined&&p.type!=='kitchenCancel'?null:snap(s),res=J.action(s,p);
        if(why!==undefined){a.equal(res.ok,!why,`seed ${seed} step ${step} ${p.type}`);if(why)a.equal(res.msg,why);}
        if(b!==null&&!res.ok)a.equal(snap(s),b,`seed ${seed} step ${step} ${p.type} side effect`);
        if(res.ok&&p.type in totals)totals[p.type]++;if(res.ok&&p.type==='kitchenCancel')totals.cancel++;}
      if(r()<.05)s=JSON.parse(snap(s));
      let all=[...s.orders,...s.kitchen.dining];
      a(J.valid(s),`seed ${seed} step ${step} valid`);a(dishesOk(s));
      a.equal(s.cash,s.initialCash+s.ledger.reduce((x,e)=>x+e.delta,0));
      a(!s.orders.some(o=>s.kitchen.dining.some(x=>x.npc===o.npc)));a.equal(new Set(all.map(o=>o.seat)).size,all.length);
    }
  }
  a(totals.cook>0&&totals.serve>0&&totals.cancel>0,JSON.stringify(totals));
});

test('V30.9 broke owner can still hand-wash plates: no cash minted, hygiene penalty instead of lockup',()=>{let J=require('../src/core-v30'),s=J.create('Adi',42),d=s.kitchen29.dishes
 d.clean-=3;d.dirty+=3;s.ledger.push({t:s.t,delta:-s.cash,desc:'test drain'});s.cash=0;let clean0=s.clean
 let r=J.action(s,{type:'washDishes'});a(r.ok,r.msg);a.equal(s.cash,0);a.equal(d.dirty,0);a.equal(s.clean,Math.max(0,clean0-3));a(J.valid(s))})
