// V30.5 save migration: every historical entrypoint fixture (tools/make_save_fixtures.cjs, seed 42) must load through the
// same path ui.js uses on boot: `if(JU.valid(raw)) s=JU.migrate(raw)`. Since V30.9 index.html loads src/core-v30.js last
// before ui.js, so JU = core-v30; kitchen-v29 (engine entry named in CLAUDE.md) is exercised as well.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ENTRIES=[['core-v30',require('../src/core-v30')],['kitchen-v29',require('../src/kitchen-v29')]];
const dir=path.join(__dirname,'fixtures/saves'),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));
const leases=s=>(s.rooms||[]).map(r=>({id:r.id,tenant:r.tenant,owned:r.owned,leaseRate:r.leaseRate,rentDue:r.rentDue,rate:r.rate}));
const npcMoney=s=>s.npcs.map(n=>({id:n.id,budget:n.budget,credit:n.credit,tenant:n.tenant,savings:n.household?.savings}));

for(const [entry,J] of ENTRIES){
for(const [id,meta] of Object.entries(manifest.fixtures)){
  if(entry==='kitchen-v29'&&id==='v30-core')continue; // no downgrade contract
  test(`V30 [${entry}] migrate ${id} (${meta.entry}) preserves money, ledger, diamond, leases; no free inventory; stays valid 200 ticks`,()=>{
    const text=fs.readFileSync(path.join(dir,id+'.json'),'utf8');
    a.equal(crypto.createHash('sha256').update(text).digest('hex'),meta.sha256,'fixture bytes changed; regenerate via tools/make_save_fixtures.cjs');
    const raw=JSON.parse(text),before=clone(raw);
    a(J.valid(raw),'ui.js boot gate JU.valid(raw) rejects this save -> player progress would be dropped');
    const s=J.migrate(raw);
    a(J.valid(s));
    for(const k of ['cash','initialCash','diamond','initialDiamond','revenue','day','t','name','seed','served'])a.deepEqual(s[k],before[k],k);
    for(const k of ['ledger','diamondLog','receipts'])a.deepEqual(s[k],before[k],k+' must be byte-identical after migrate');
    const pre=leases(before);a.deepEqual(leases(s).slice(0,pre.length).map(r=>[r.id,r.tenant]),pre.map(r=>[r.id,r.tenant]),'existing room tenants');
    a.deepEqual(before.npcs.filter(n=>n.tenant).map(n=>n.id).sort(),(s.rooms||[]).filter(r=>r.tenant).map(r=>r.tenant).sort(),'every tenant NPC housed in exactly one room');
    if(before.admissions){a.deepEqual(leases(s),pre,'room leases (V12+ schema) exact');a.deepEqual(s.npcs.map(n=>[n.id,n.rentDue,n.memberDue,n.gymRate]),before.npcs.map(n=>[n.id,n.rentDue,n.memberDue,n.gymRate]),'NPC lease/membership dues exact');}
    a.deepEqual(npcMoney(s).map(({id,budget,credit,tenant})=>({id,budget,credit,tenant})),npcMoney(before).map(({id,budget,credit,tenant})=>({id,budget,credit,tenant})),'NPC money/tenancy');
    for(const [k,q] of Object.entries(s.stock))a.equal(q,Object.hasOwn(before.stock,k)?before.stock[k]:0,'stock '+k+' (no free inventory)');
    for(const [k,lots] of Object.entries(s.lots||{}))if(!Object.hasOwn(before.lots||{},k))a.deepEqual(lots,[],'new lot '+k);
    a.equal(s.kitchen29.dishes.total,s.kitchen29.dishes.clean+s.kitchen29.dishes.dirty+s.kitchen.dining.length);
    a.deepEqual(J.migrate(clone(s)),s,'migrate must be idempotent');
    const rt=JSON.parse(JSON.stringify(s));a.deepEqual(rt,s);a(J.valid(rt),'JSON round trip');
    const tampered=clone(s);tampered.cash+=1;a(!J.valid(tampered),'tampered cash must be rejected');
    for(let i=0;i<200;i++){J.tick(s);a(J.valid(s),`tick ${i}`);}
    a.equal(s.cash,s.initialCash+s.ledger.reduce((x,e)=>x+e.delta,0));
    a.deepEqual(s.ledger.slice(0,before.ledger.length),before.ledger,'historic ledger entries never rewritten by later ticks');
    a(J.valid(JSON.parse(JSON.stringify(s))));
  });
}

// FINDING V30.5-D1 (src/admissions.js migrate, not QA-owned): pre-V12 saves get every existing tenant's and gym member's
// next due date rewritten to day+30 (e.g. day 10, due 15 -> 40) and room rate null -> 450000 / rate*4. Lease terms are
// not preserved exactly. Kept as `todo` (assertion still runs and is reported) pending an owner/design decision.
for(const [id,meta] of Object.entries(manifest.fixtures)){
  const raw=JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8'));if(raw.admissions)continue;
  test(`V30.5-D1 [${entry}] pre-V12 ${id}: tenant rent and gym membership due dates survive migration`,{todo:'V30.5-D1 admissions.migrate rewrites rentDue/memberDue to day+30'},()=>{
    const before=clone(raw),s=J.migrate(raw);
    a.deepEqual(s.npcs.map(n=>[n.id,n.rentDue,n.memberDue]),before.npcs.map(n=>[n.id,n.rentDue,n.memberDue]));
  });
}

test(`V30 [${entry}] fresh save JSON round trip is lossless and valid after reload + 200 ticks`,()=>{
  const s=J.create('Adi',42);J.action(s,{type:'buy',item:'beras',qty:5});J.tick(s,50);
  const text=JSON.stringify(s),r=JSON.parse(text);
  a(J.valid(r));const m=J.migrate(r);a.equal(JSON.stringify(m),text,'migrate on a current save must be a no-op');
  for(let i=0;i<200;i++){J.tick(m);a(J.valid(m));}
});
}

test('V30 fixtures cover every legacy entrypoint the generator lists',()=>{
  a.deepEqual(Object.keys(manifest.fixtures).length,14);
  a(Object.values(manifest.fixtures).some(f=>f.tenants>0&&f.ownedRooms>0),'at least one fixture has owned rooms with tenants');
  a(Object.values(manifest.fixtures).every(f=>f.diamondLog>0),'every fixture has a diamond spend');
});
