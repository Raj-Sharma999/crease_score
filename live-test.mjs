import worker from './dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
for(const file of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+file,'utf8'))
const DB={}
DB.prepare=sql=>{
 const wrap=(...args)=>({bind:wrap,run:()=>({meta:db.prepare(sql).run(...args)}),first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)})})
 return wrap()
}
const id=crypto.randomUUID(),origin='https://example.org'
const req=(path,user,body)=>worker.fetch(new Request(origin+'/api/'+path,{method:body?(path==='activate'?'POST':'PUT'):'GET',headers:{Origin:origin,'X-Crease':'1','X-Account':'crease.user.'+user,...(user?{'oai-authenticated-user-id':user}:{})},body}),{DB,SETUP_CODE:'test'})
const send=(user,base,rev,shared)=>req(id,user,JSON.stringify({base,rev,shared,game:{limit:20,events:[]}}))
assert.equal((await req('mine')).status,401)
assert.equal((await send('A',0,1,false)).status,200)
assert.equal((await req(id)).status,404)
assert.equal((await send('A',1,2,true)).status,200)
assert.equal((await send('B',2,3,true)).status,403)
assert.equal((await send(null,2,3,true)).status,401)
assert.equal((await send('A',1,3,true)).status,409)
assert.equal((await (await req(id)).json()).rev,2)
assert.equal((await (await req('mine','A')).json()).games[0].live.base,2)
console.log('Access, recovery and stale write tests passed')
const squad={name:'Falcons',names:Array.from({length:15},(_,i)=>'Player '+i),roles:[0,1,3,5]}
const save=async (team,user='A')=>worker.fetch(new Request(origin+'/api/teams',{method:'PUT',headers:{Origin:origin,'X-Crease':'1','X-Account':'crease.user.'+user,'oai-authenticated-user-id':user},body:JSON.stringify(team)}),{DB,SETUP_CODE:'test'})
assert.equal((await save(squad,'B')).status,200)
assert.equal((await save({...squad,names:squad.names.slice(0,10)})).status,400)
assert.equal((await save(squad)).status,200)
assert.deepEqual(await (await req('teams','A')).json(),[squad])
assert.equal((await req('teams')).status,401)
console.log('Private squad tests passed')
assert.deepEqual((await (await req('mine','B')).json()).games,[])
const league={id:crypto.randomUUID(),name:'Cup',teams:['A','B','C']}
assert.equal((await req('leagues','A',JSON.stringify(league))).status,200)
assert.deepEqual(await (await req('leagues','B')).json(),[])
assert.deepEqual(await (await req('leagues','A')).json(),[league])
