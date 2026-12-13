const vm = require('vm'), fs=require('fs'), assert=require('assert');
const location = new URL('https://amessbee.github.io/timer/service-worker.js');
const listeners={}, data=new Map();
const href=r=>new URL(r.url||r,location).href;
const cache={match:async r=>data.get(href(r))?.clone(), put:async(r,res)=>data.set(href(r),res.clone()),keys:async()=>Array.from(data.keys(),url=>new Request(url))};
let offline=false;
const ctx={FetchEvent:class {},URL,location,console,Request,Response,Headers,setTimeout,clearTimeout,URLSearchParams,
  caches:{open:async()=>cache, match:cache.match},registration:{scope:new URL('.',location).href},
  addEventListener:(type,f)=>(listeners[type]??=[]).push(f),
  fetch:async r=>{if(offline) throw Error('network unavailable');return new Response(fs.readFileSync('build/'+new URL(href(r)).pathname.slice(7)))}
};
ctx.self=ctx;
vm.runInNewContext(fs.readFileSync('build/service-worker.js','utf8'),ctx);
async function dispatch(type,path) {
 const jobs=[];let answer;
 const e={type,waitUntil:p=>jobs.push(p),respondWith:p=>answer=p,request:new Request(href(path||'.'))};
 for(const f of listeners[type])f(e);
 await Promise.all(jobs);return answer;
}
(async()=>{
 await dispatch('install');await dispatch('activate');offline=true;
 const assets=JSON.parse(fs.readFileSync('build/asset-manifest.json')).entrypoints;
 for(const path of ['.','index.html','manifest.json','logo192.png','logo512.png','favicon.ico',...assets]){
   const response=await dispatch('fetch',path);
   assert(response?.ok,path);
   assert.deepStrictEqual(Buffer.from(await response.arrayBuffer()),fs.readFileSync('build/'+(path==='.'?'index.html':path)));
   console.log('Offline OK',path);
 }
})().catch(err=>{console.error(err.stack);process.exitCode=1})
