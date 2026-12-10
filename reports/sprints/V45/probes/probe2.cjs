const R='d:/Code/Personal/Games/Juragan Universe/';const http=require('node:http');
const {createServer}=require(R+'server/index.cjs'),J=require(R+'src/kitchen-v29');
let s=J.create('Adi',8),n=0;for(let i=0;i<5;i++)if(J.action(s,{type:'purchase',sku:'large',receipt:'demo:x'+i}).ok)n++;console.log('localMint ok count',n,'diamond',s.diamond,'valid',J.valid(s));
let {server,db}=createServer({demo:true,adminToken:'sandbox-owner-token-123456789'});server.listen(0,'127.0.0.1',()=>{let port=server.address().port;
let req=http.request({host:'127.0.0.1',port,path:'/api/guest',method:'POST',headers:{'content-type':'application/json',host:'evil.example:'+port,origin:'http://evil.example:'+port}},res=>{console.log('rebind status',res.statusCode,res.headers['set-cookie']);res.resume();
 // unhandled: HEAD on API
 server.close();db.close();});req.end('{}');});
