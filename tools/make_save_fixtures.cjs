// V30.5: deterministic legacy save fixtures (seed 42) from every historical entrypoint still in src/ (+ current core-v30).
// Output = exactly what ui.js would write to localStorage (JSON.stringify(state)), one file per entrypoint,
// plus manifest.json with sha256 and the driver result. Re-running must produce byte-identical files.
// Scenario note: SEEDED FUNDING + XP (same pattern as tools/soak-v16.cjs: cash added to BOTH initialCash and cash,
// so the ledger invariant holds). This is NOT organic progression; it exists only to populate rooms/leases/diamond.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'tests/fixtures/saves');
const versions=[['v2-engine','engine'],['v6-universe','universe'],['v7-neighborhood','neighborhood'],['v8-life','life'],['v12-admissions','admissions'],['v13-household','household'],['v14-relationships','relationships'],['v15-training','training'],['v16-property','property-v16'],['v17-market','market-v17'],['v19-sector','sector-v19'],['v23-kitchen','kitchen-v23'],['v29-kitchen','kitchen-v29'],['v30-core','core-v30']];
const SEED=42,FUND=10000000,DAYS=9;
function drive(J){
  const s=J.create('Adi',SEED),log={};
  const act=a=>{let r;try{r=J.action(s,a);}catch(e){r={ok:false,msg:'THROW '+e.message};}log[a.type]=log[a.type]||{ok:0,fail:0};log[a.type][r.ok?'ok':'fail']++;return r;};
  s.initialCash+=FUND;s.cash+=FUND;s.xp=300;
  act({type:'hire'});
  for(const item of ['beras','telur','kopi','mie'])act({type:'buy',item,qty:10});
  act({type:'job',job:'kos'});act({type:'job',job:'gym'});
  const j=s.jobs.find(x=>x.status==='active');if(j)act({type:'skip',id:j.id,cost:Math.ceil(j.remaining/5)}); // diamond spend -> diamondLog
  J.tick(s,125);
  act({type:'cafeBuild'});
  for(const room of [1,2,3]){act({type:'roomBuy',room});act({type:'roomPlace',room,kind:'bed',x:0,y:0});act({type:'roomPlace',room,kind:'fan',x:1,y:0});act({type:'roomList',room,value:true});}
  for(let d=0;d<DAYS;d++){
    for(let i=0;i<288;i++){
      for(const o of s.orders.slice()){if(o.stage==='waiting')act({type:'cook',id:o.id});else if(o.stage==='ready')act({type:'serve',id:o.id});}
      if(s.kitchen29&&s.kitchen29.dishes.dirty>=4)act({type:'washDishes'});
      J.tick(s);
    }
    for(const x of (s.admissions?.applications||[]).filter(x=>x.status==='pending'))act({type:'application',id:x.id,choice:'approve'});
    for(const k of ['beras','telur','kopi','mie'])if(s.stock[k]<5)act({type:'buy',item:k,qty:10});
  }
  return {s,log};
}
fs.mkdirSync(out,{recursive:true});
const manifest={generator:'tools/make_save_fixtures.cjs',seed:SEED,funded:FUND,xp:300,days:DAYS,scenario:'seeded funding + XP fixture (not organic); actions via each entrypoint action(); 125 + '+DAYS+'x288 ticks',fixtures:{}};
for(const [id,mod] of versions){
  const J=require(path.join(root,'src',mod));
  const {s,log}=drive(J);
  if(!J.valid(s))throw Error(id+' invalid under its own entrypoint');
  const text=JSON.stringify(s);
  fs.writeFileSync(path.join(out,id+'.json'),text);
  manifest.fixtures[id]={entry:'src/'+mod+'.js',sha256:crypto.createHash('sha256').update(text).digest('hex'),bytes:text.length,t:s.t,day:s.day,cash:s.cash,ledger:s.ledger.length,diamond:s.diamond,diamondLog:s.diamondLog.length,served:s.served,tenants:(s.rooms||[]).filter(r=>r.tenant).length,ownedRooms:(s.rooms||[]).filter(r=>r.owned).length,actions:log};
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,1)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(manifest.fixtures).map(([k,v])=>[k,{cash:v.cash,ledger:v.ledger,diamond:v.diamond,tenants:v.tenants,owned:v.ownedRooms,served:v.served}]))));
