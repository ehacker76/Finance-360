const fontFiles=/*FONTS*/{}
const html=/*HTML*/"";
const adminHTML=/*ADMIN*/"";
/*SHARED*/
export default {async fetch(req,env){
let path=new URL(req.url).pathname,headers={'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'};
if(path==='/manifest.webmanifest')return Response.json({name:'Finance 360°',short_name:'Finance 360°',display:'standalone',start_url:'/',theme_color:'#3a2578',background_color:'#f3f1f8',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml'}]})
if(fontFiles[path])return new Response(Uint8Array.from(atob(fontFiles[path]),c=>c.charCodeAt(0)),{headers:{'content-type':'font/woff2','cache-control':'public, max-age=31536000, immutable'}})
if(path==='/icon.svg')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#3a2578"/><path stroke="#fff" stroke-width="11" stroke-linecap="round" d="M29 70V54M50 70V41M71 70V28"/></svg>',{headers:{'Content-Type':'image/svg+xml'}})
let user=req.headers.get('oai-authenticated-user-id'),db=env.DB
let json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}})
if(path==='/sw.js')return new Response("self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))\nself.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))\nself.addEventListener('push',e=>e.waitUntil((async()=>{\n let m=e.data?.json()||{}\n if(!m.test&&m.day!==new Date(Date.now()+21600000).toISOString().slice(0,10))return\n await self.registration.showNotification(m.test?'Finance 360\u00b0':'Loan reminders',{body:m.body||'Open Finance 360° to review.',tag:m.test?'hf-test':'hf-loans',icon:'/icon.svg'})\n})()))\nself.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow('/?loans=1'))})\n",{headers:{'content-type':'application/javascript','cache-control':'no-cache'}})
if(path==='/reminder-delivery'){
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('sec-fetch-site')==='cross-site')return json({},403)
 return processPush(env,json)
}
if(path==='/partner-service')return customer(req,env,json)
if(path==='/admin'||path.startsWith('/admin/'))return manager(req,env,json,user,path)
if(!user)return json({error:'Sign in required'},401)
let owner=(await db.prepare('SELECT owner FROM ledgers LIMIT 1').first())?.owner
let personal=owner===user,partner=owner&&!personal
if(path==='/push'){
 if(!personal||req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('sec-fetch-site')!=='same-origin')return json({},403)
 return pushSetup(env,'o:'+user,0,await req.json(),json)
}
if(path==='/invite'){if(!personal||req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('sec-fetch-site')==='cross-site')return json({},403);return membership(db,'main:'+user,await req.json(),json)}
if(path==='/login-status')return json({partner:!!partner,initialized:!!owner})
if(path==='/statement'){
 if(req.method!=='GET'||!partner)return json({},403)
 let code=(await db.prepare('SELECT code FROM partner_accounts WHERE visitor=?').bind(user).first())?.code
 if(!code)return json({reports:[]})
 let row=await db.prepare('SELECT data FROM ledgers WHERE owner=?').bind(owner).first()
 let ledger=JSON.parse(row.data),reports=[]
 let h=new URL(req.url).searchParams.get('month')||new Date(Date.now()+21600000).toISOString().slice(0,7)
 if(!/^\d{4}-(0[1-9]|1[012])$/.test(h))return json({},400)
 for(let b of ledger.wallets)if(b.firm)for(let p of b.partners||[]){
  if(p.access?.code===code&&['own','summary'].includes(p.access.scope))reports.push(statement(b,p,ledger.tx,h,p.access.scope))
 }
 return json({reports})
}
if(!['/ledger','/register','/verify'].includes(path))return new Response(html,{headers})
if(req.method==='POST'&&(req.headers.get('Content-Type')!=='application/json'||req.headers.get('Sec-Fetch-Site')==='cross-site'))return json({},403)
if(path==='/register'){
 if(req.method!=='POST'||!partner)return json({},403)
 let contact=req.headers.get('oai-authenticated-user-email')||'No email provided'
 await db.prepare('INSERT INTO partner_accounts(visitor,code,contact) VALUES(?,?,?) ON CONFLICT(visitor) DO UPDATE SET contact=excluded.contact').bind(user,crypto.randomUUID(),contact).run()
 return json(await db.prepare('SELECT code,contact FROM partner_accounts WHERE visitor=?').bind(user).first())
}
if(path==='/verify'){
 if(!personal||req.method!=='POST')return json({},403)
 let row=await db.prepare('SELECT contact FROM partner_accounts WHERE code=?').bind((await req.json()).code).first()
 return row?json(row):json({},404)
}
if(partner)return json({},403)
if(req.method==='GET')return Response.json(await db.prepare('SELECT data,revision FROM ledgers WHERE owner=?').bind(user).first()||{revision:0},{headers:{'Cache-Control':'no-store'}})
if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json'||req.headers.get('Sec-Fetch-Site')==='cross-site')return new Response(null,{status:403})
let {revision,data}=await req.json()
if(typeof data!=='string'||data.length>1400000)return new Response(null,{status:413})
let ledger
try{ledger=JSON.parse(data)}catch{return json({},400)}
if(!Array.isArray(ledger?.wallets)||!Array.isArray(ledger.tx)||ledger.demo)return json({},400)
let seen=new Set()
for(let b of ledger.wallets){
 let linked=new Set()
 for(let p of b.partners||[])if(p.access){
 let {scope,code}=p.access
 if(!b.firm||linked.has(code)||!['own','summary'].includes(scope)||typeof code!=='string')return json({},400)
 if(!seen.has(code)&&!await db.prepare('SELECT code FROM partner_accounts WHERE code=?').bind(code).first())return json({},400)
 seen.add(code);linked.add(code)
 }}
let r=await (revision?db.prepare('UPDATE ledgers SET revision=revision+1,data=? WHERE owner=? AND revision=?').bind(data,user,revision):db.prepare('INSERT OR IGNORE INTO ledgers SELECT ?,1,? WHERE NOT EXISTS (SELECT 1 FROM ledgers)').bind(user,data)).run()
return new Response(null,{status:r.meta.changes?200:409})
}}
