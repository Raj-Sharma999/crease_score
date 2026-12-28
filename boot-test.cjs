const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('fs')
async function bootTest(mode){
 const elements={},localStorage={crease:JSON.stringify([{private:true}])}
 const ctx={localStorage,window:{addEventListener(){}},navigator:{},location:{search:mode==='viewer'?'?match=a':''},document:{body:{classList:{add(){}}},querySelector:s=>elements[s]??={remove(){}}},URLSearchParams,AbortSignal,setInterval(){},setTimeout(){},fetch:async url=>({status:mode==='guest'?401:200,ok:true,json:async()=>url.endsWith('mine')?{account:'B',games:[]}:mode==='viewer'?{rev:1,game:vm.runInContext('demo()',ctx)}:[]})}
 vm.createContext(ctx)
 await vm.runInContext(fs.readFileSync('dist/app.js','utf8'),ctx)
 if(mode==='viewer')await new Promise(r=>setImmediate(r))
 assert.match(elements.main.innerHTML,/Match centre/)
 if(mode==='viewer')assert.doesNotMatch(elements.main.innerHTML,/Scoring pad/)
 else assert.match(elements.main.innerHTML,/Quick match/)
 assert.ok(!JSON.stringify(localStorage['crease.user.B']||'').includes('private'))
}
Promise.all(['guest','user','viewer'].map(bootTest)).then(()=>console.log('Guest, signed-in and spectator startup passed'))
