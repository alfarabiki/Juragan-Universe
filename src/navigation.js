(function(root){'use strict';
const doors={home:[3,5],work:[4,19],warung:[10,12],kos:[16,10],gym:[22,10],laundry:[16,18],retail:[22,18],cafe:[3,23],park:[8,19],hospital:[26,23]};
const obstacles=[[1,1,4,4],[6,1,4,4],[14,0,6,3],[20,0,6,3],[1,15,5,4],[7,16,4,3],[1,7,4,3],[7,8,6,4],[13,5,6,5],[19,5,6,5],[13,13,5,5],[19,13,6,5],[1,20,5,3],[24,20,3,3]];
const walkable=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=28&&y>=0&&y<=24&&!obstacles.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h);
const cache=new Map(),key=(x,y)=>y*29+x;
function route(from,to){if(!Object.hasOwn(doors,from)||!Object.hasOwn(doors,to))throw Error('unknown place');let k=from+'>'+to;if(cache.has(k))return cache.get(k).map(p=>p.slice());let [sx,sy]=doors[from],[tx,ty]=doors[to],start=key(sx,sy),end=key(tx,ty),prev=new Map([[start,null]]),q=[[sx,sy]];for(let i=0;i<q.length&&!prev.has(end);i++){let [x,y]=q[i];for(let [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){let a=x+dx,b=y+dy,v=key(a,b);if(walkable(a,b)&&!prev.has(v)){prev.set(v,key(x,y));q.push([a,b]);}}}if(!prev.has(end))throw Error('disconnected '+k);let p=[];for(let v=end;v!==null;v=prev.get(v))p.push([v%29,Math.floor(v/29)]);p.reverse();cache.set(k,p);return p.map(x=>x.slice());}
function position(j,t,places){if(!j.target)return places[j.place].slice();let p=j.path||route(j.place,j.target);let f=Math.max(0,Math.min(1,(t-j.depart)/(j.arrive-j.depart)))*(p.length-1),i=Math.floor(f),a=p[i],b=p[Math.min(i+1,p.length-1)];return [a[0]+(b[0]-a[0])*(f-i),a[1]+(b[1]-a[1])*(f-i)];}
function validPath(j){if(!j.target)return !j.path;let p=j.path;return Array.isArray(p)&&p.length>=2&&p[0].join()===doors[j.place]?.join()&&p.at(-1).join()===doors[j.target]?.join()&&p.every((a,i)=>Array.isArray(a)&&a.length===2&&walkable(...a)&&(!i||Math.abs(a[0]-p[i-1][0])+Math.abs(a[1]-p[i-1][1])===1));}
const api={doors,obstacles,walkable,route,position,validPath};if(typeof module!=='undefined')module.exports=api;else root.JUNav=api;
})(globalThis);
