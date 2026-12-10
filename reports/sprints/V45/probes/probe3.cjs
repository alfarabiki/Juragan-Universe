const J=require('d:/Code/Personal/Games/Juragan Universe/src/kitchen-v29');
let s=J.create('Adi',9);s.price.nasi='"><img src=x onerror=alert(1)>';console.log('xss price valid',J.valid(s),'migrated valid',J.valid(J.migrate(JSON.parse(JSON.stringify(s)))));
let t=J.create('Adi',9);let p=JSON.parse(JSON.stringify(t).replace('{','{"__proto__":{"polluted":1},'));J.migrate(p);console.log('proto polluted',({}).polluted===1);
