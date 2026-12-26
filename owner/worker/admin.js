async function manager(req,env,json,user,path){
 const db=env.DB,contact=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 const deny=()=>json({error:'Owner access required'},403)
 if(!user||!env.OWNER_CONTACT||contact!==env.OWNER_CONTACT)return deny()
 // Native owner-only site access is required. Pin the site-scoped subject on first owner visit.
 let pin=await db.prepare('SELECT principal FROM site_manager WHERE singleton=1').first()
 if(!pin){
  await db.prepare('INSERT OR IGNORE INTO site_manager VALUES(1,?)').bind(user).run()
  pin=await db.prepare('SELECT principal FROM site_manager WHERE singleton=1').first()
 }
 if(pin?.principal!==user)return deny()
 if(path==='/admin')return new Response(adminHTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
 if(path!=='/admin/accounts')return deny()
 const now=Date.now()
 if(req.method==='POST'){
  if(req.headers.get('content-type')!=='application/json'||req.headers.get('x-admin-action')!=='status'||req.headers.get('sec-fetch-site')!=='same-origin')return deny()
  const {id,suspended,version}=await req.json()
  if(typeof id!=='string'||typeof suspended!=='boolean'||!Number.isSafeInteger(version))return json({},400)
  const result=await db.batch([
   db.prepare('UPDATE customers SET suspended=?,generation=generation+1 WHERE id=? AND suspended<>? AND generation=?').bind(+suspended,id,+suspended,version),
   db.prepare('INSERT INTO account_actions(account,suspended,at_ms) SELECT ?,?,? WHERE changes()=1').bind(id,+suspended,now),
   db.prepare('DELETE FROM login_sessions WHERE account=? AND generation<>(SELECT generation FROM customers WHERE id=?)').bind(id,id)
  ])
  return result[0].meta.changes?json({ok:true}):json({error:'Refresh the list'},409)
 }
 if(req.method!=='GET')return deny()
 const q=new URL(req.url).searchParams,search=(q.get('q')||'').toLowerCase().slice(0,180),filter=q.get('filter'),page=Math.max(0,Math.min(1e6,parseInt(q.get('page'))||0))
 let day=86400000,start=Math.floor((now+21600000)/day)*day-21600000
 let prefix='WITH pulse AS (SELECT account,generation FROM login_sessions WHERE pulse>=? AND expires>? GROUP BY account,generation), roster AS (SELECT c.id,c.email,c.generation AS version,c.created,c.last_seen,c.suspended,(p.account IS NOT NULL AND c.suspended=0) AS online FROM customers c LEFT JOIN pulse p ON p.account=c.id AND p.generation=c.generation) '
 let where=' WHERE instr(email,?)>0'+({online:' AND online=1',active:' AND suspended=0',blocked:' AND suspended=1',today:' AND created>=?'}[filter]||'')
 let args=[now-90000,now,search,...(filter==='today'?[start]:[])]
 let counts=await db.prepare(prefix+'SELECT count(*) total,coalesce(sum(suspended),0) blocked,coalesce(sum(online),0) online,coalesce(sum(created>=?),0) today FROM roster').bind(now-90000,now,start).first()
 let n=await db.prepare(prefix+'SELECT count(*) n FROM roster'+where).bind(...args).first()
 let list=await db.prepare(prefix+'SELECT id,email,version,created,last_seen,suspended,online FROM roster'+where+' ORDER BY created DESC,id LIMIT 20 OFFSET ?').bind(...args,page*20).all()
 let trend=await db.prepare('SELECT CAST((created-?)/86400000 AS INTEGER) AS idx,count(*) AS n FROM customers WHERE created>=? GROUP BY idx').bind(start-6*day,start-6*day).all()
 return json({counts,users:list.results,matched:n.n,now,start,trend:trend.results})
}
