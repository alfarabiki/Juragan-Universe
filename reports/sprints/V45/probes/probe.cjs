const R='d:/Code/Personal/Games/Juragan Universe/';
const {store}=require(R+'server/store.cjs'),{createServer}=require(R+'server/index.cjs'),J=require(R+'src/kitchen-v29');
const out={};
// 1. tampered diamond snapshot
let d=store(),u=d.guest(),s=J.create('Adi',7);s.initialDiamond=1e9;s.diamond=1e9;
out.tamperValid=J.valid(s);try{out.tamperPut=d.putSave(u.id,0,s);out.tamperStoredDiamond=d.getSave(u.id).state.diamond;}catch(e){out.tamperPut='rejected '+e.message;}
// 1b. local demo receipt mint
let s2=J.create('Adi',8);let r=J.action(s2,{type:'buy',sku:'large',receipt:'demo:anything-'+Math.random()});out.localMint=r;out.localDiamondAfter=s2.diamond;
// 1c. local skip with diamond
out.wallet=d.wallet(u.id);
// 2. placeholder token accepted
try{let x=createServer({demo:true,adminToken:'replace-with-a-random-long-secret'});out.placeholderAccepted=true;x.db.close();}catch(e){out.placeholderAccepted=false;}
try{let x=createServer({demo:true,adminToken:'a'.repeat(24)});out.lowEntropyAccepted=true;x.db.close();}catch(e){out.lowEntropyAccepted=false;}
// 3. session schema: no expiry
out.sessionCols=require('node:sqlite');
(async()=>{let {server,db}=createServer({demo:true,adminToken:'sandbox-owner-token-123456789'});await new Promise(r=>server.listen(0,'127.0.0.1',r));let port=server.address().port,url='http://127.0.0.1:'+port;
// 4. rebinding: Host+Origin attacker-chosen
let rb=await fetch(url+'/api/guest',{method:'POST',headers:{'content-type':'application/json',host:'evil.example:'+port,origin:'http://evil.example:'+port},body:'{}'});out.rebindStatus=rb.status;
// 5. guest flood
let codes={};for(let i=0;i<200;i++){let q=await fetch(url+'/api/guest',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});codes[q.status]=(codes[q.status]||0)+1;}out.guestFlood=codes;out.accounts=db.owner().accounts;
// 6. owner brute force
let oc={};for(let i=0;i<200;i++){let q=await fetch(url+'/api/owner',{headers:{authorization:'Bearer wrong'+i}});oc[q.status]=(oc[q.status]||0)+1;}out.ownerBrute=oc;
// 7. headers
let h=await fetch(url+'/owner.html');out.ownerHeaders=Object.fromEntries(h.headers);
let g=await fetch(url+'/api/guest',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});out.setCookie=g.headers.get('set-cookie');
// 8. sandbox mint via HTTP without receipt
let ck=g.headers.get('set-cookie').split(';')[0];let p=await fetch(url+'/api/sandbox/purchase',{method:'POST',headers:{cookie:ck,'content-type':'application/json'},body:JSON.stringify({key:'anykey-'+Date.now(),sku:'mega'})});out.httpMint=[p.status,await p.json()];
// 9. path traversal attempts
for(let t of ['/src/%2e%2e/server/store.cjs','/src/..%2fserver%2fstore.cjs','/..%2f..%2fpackage.json','/src/con.js','/src/../server/store.cjs'])out['trav '+t]=(await fetch(url+t)).status;
// 10. spend not bound to job
let sp=await fetch(url+'/api/sandbox/spend',{method:'POST',headers:{cookie:ck,'content-type':'application/json'},body:JSON.stringify({key:'job-not-exist-1',minutes:60})});out.spendUnbound=[sp.status,await sp.json()];
// 11. CSRF: no Origin header, text/plain
let cs=await fetch(url+'/api/sandbox/purchase',{method:'POST',headers:{cookie:ck,'content-type':'text/plain'},body:'{}'});out.textPlain=cs.status;
// 12. Error message leakage (non-status error) - getSave with no session
out.noSession=(await fetch(url+'/api/wallet')).status;
server.close();db.close();delete out.sessionCols;console.log(JSON.stringify(out,null,1));})();
