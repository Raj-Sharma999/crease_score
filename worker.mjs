const uuid=/^[a-f0-9-]{36}$/
export default {async fetch(request,env){
 const path=new URL(request.url).pathname
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
 if(!path.startsWith('/api/')){
 const asset=assets[path==='/'?'/index.html':path]
 if(!asset)return reply({},404)
 return new Response(Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)),{headers:{'Content-Type':asset[0],'Cache-Control':'no-cache'}})
 }
 const id=path.slice(5)
 const uid=request.headers.get('oai-authenticated-user-id')
 const db=env.DB
 if(uuid.test(id)&&request.method==='GET'){
 const row=await db.prepare('SELECT score,rev FROM matches WHERE id=? AND shared=1').bind(id).first()
 return row?reply({game:JSON.parse(row.score),rev:row.rev}):reply({},404)
 }
 if(!uid)return reply({},401)
 if(id!=='mine'&&request.headers.get('X-Account')!=='crease.user.'+uid)return reply({},403)
 const owner=await db.prepare('SELECT uid FROM scorer WHERE singleton=1').first()
 if(request.method!=='GET'&&(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('X-Crease')!=='1'))return reply({},403)
 if(id==='leagues'){
 if(request.method==='GET'){
 const rows=await db.prepare('SELECT data FROM leagues WHERE owner=? ORDER BY rowid DESC').bind(uid).all()
 return reply(rows.results.map(r=>JSON.parse(r.data)))
 }
 if(request.method!=='PUT')return reply({},405)
 const l=await request.json().catch(()=>null)
 if(!l||!uuid.test(l.id)||typeof l.name!=='string'||!l.name.trim()||l.name.length>60||!Array.isArray(l.teams)||l.teams.length<2||l.teams.length>16||!l.teams.every(n=>typeof n==='string'&&n.length<=35)||new Set(l.teams).size!==l.teams.length)return reply({},400)
 await db.prepare('INSERT INTO leagues(owner,id,data) VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data').bind(uid,l.id,JSON.stringify({id:l.id,name:l.name,teams:l.teams})).run()
 return reply({})
 }
 if(id==='teams'){
 if(request.method==='GET'){
 const rows=await db.prepare('SELECT squad FROM teams WHERE owner=? ORDER BY name').bind(uid).all()
 return reply(rows.results.map(r=>JSON.parse(r.squad)))
 }
 if(request.method!=='PUT')return reply({},405)
 const team=await request.json().catch(()=>null)
 if(!team||typeof team.name!=='string'||!team.name.trim()||team.name.length>35||!Array.isArray(team.names)||team.names.length<11||team.names.length>15||!team.names.every(n=>typeof n==='string'&&n.trim()&&n.length<=45)||new Set(team.names.map(n=>n.trim().toLowerCase())).size!==team.names.length||!Array.isArray(team.roles)||team.roles.length!==4||team.roles[0]===team.roles[1]||!team.roles.every(i=>Number.isInteger(i)&&i>=0&&i<11))return reply({},400)
 const {name,names,roles}=team
 await db.prepare('INSERT INTO teams(owner,name,squad) VALUES(?,?,?) ON CONFLICT(owner,name) DO UPDATE SET squad=excluded.squad').bind(uid,name.trim().toLowerCase(),JSON.stringify({name,names,roles})).run()
 return reply({})
 }
 if(id==='mine'&&request.method==='GET'){
 const rows=await db.prepare('SELECT id,score,rev,shared FROM matches WHERE owner=? ORDER BY changed DESC').bind(uid).all()
 return reply({account:uid,original:owner?.uid===uid,games:rows.results.map(r=>({...JSON.parse(r.score),live:{id:r.id,base:r.rev,rev:r.rev,shared:!!r.shared}}))})
 }
 if(request.method!=='PUT'||!uuid.test(id))return reply({},405)
 const body=await request.text()
 if(body.length>180000)return reply({},413)
 let data
 try{data=JSON.parse(body)}catch{return reply({},400)}
 const g=data?.game
 if(!Number.isSafeInteger(data?.rev)||!Number.isInteger(g?.limit)||!Array.isArray(g.events)||g.events.length>2000||!g.events.every(e=>e&&['','Wd','Nb','B','Lb','Bowled','Caught','LBW','Stumped','Hit wicket','Run out','start','end','swap','bowler'].includes(e.type)&&Number.isInteger(e.n)&&e.n>=0&&e.n<=6))return reply({},400)
 const {base,rev,shared,legacy}=data
 if(!Number.isSafeInteger(base)||rev<=base||typeof shared!=='boolean'||g.live)return reply({},400)
 const score=JSON.stringify(g)
 const row=await db.prepare('SELECT owner,rev,score,shared FROM matches WHERE id=?').bind(id).first()
 if(row&&row.owner===uid&&row.rev===rev&&row.score===score&&!!row.shared===shared)return reply({})
 if(row&&row.owner&&row.owner!==uid)return reply({},403)
 const write=row?await db.prepare('UPDATE matches SET owner=?,rev=?,score=?,shared=?,changed=? WHERE id=? AND ((owner=? AND rev=?) OR (owner IS NULL AND secret=? AND rev<=?))').bind(uid,rev,score,+shared,Date.now(),id,uid,base,legacy||'',base).run():
 await db.prepare('INSERT OR IGNORE INTO matches(id,secret,rev,score,owner,shared,changed) VALUES(?,?,?,?,?,?,?)').bind(id,crypto.randomUUID(),rev,score,uid,+shared,Date.now()).run()
 return reply({},write.meta.changes?200:409)
}}
