const test=require('node:test'),a=require('node:assert/strict'),http=require('node:http'),{createServer}=require('../server/index.cjs')
const req=(port,o)=>new Promise((ok,no)=>{let r=http.request({host:'127.0.0.1',port,...o},res=>{res.resume();res.on('end',()=>ok(res.statusCode))});r.on('error',no);r.end(o.body||'')})
test('V30 F-03 placeholder and low-entropy admin tokens rejected',()=>{
 a.throws(()=>createServer({demo:true,adminToken:'replace-with-a-random-long-secret'}))
 a.throws(()=>createServer({demo:true,adminToken:'a'.repeat(40)}))})
test('V30 F-03/F-05 owner digest compare and Host allowlist (DNS rebinding)',async()=>{let {server,db}=createServer({demo:true,adminToken:'sandbox-owner-token-123456789'})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let port=server.address().port
 try{a.equal(await req(port,{path:'/api/owner',headers:{authorization:'Bearer x'}}),403)
  a.equal(await req(port,{path:'/api/owner',headers:{authorization:'Bearer sandbox-owner-token-123456789'}}),200)
  a.equal(await req(port,{method:'POST',path:'/api/guest',headers:{host:'evil.example:'+port,origin:'http://evil.example:'+port,'content-type':'application/json'},body:'{}'}),421)
 }finally{server.close();db.close?.()}})
