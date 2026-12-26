const encoded=x=>new TextEncoder().encode(x)
const hex=arr=>Array.from(new Uint8Array(arr),i=>i.toString(16).padStart(2,'0')).join('')
const rnd=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const digest=async x=>hex(await crypto.subtle.digest('SHA-256',encoded(x)))
const emailOK=x=>typeof x==='string'&&x.length<=180&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
async function derive(password,salt,pepper){
 let secret=await crypto.subtle.importKey('raw',encoded(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 let v=await crypto.subtle.sign('HMAC',secret,encoded(password))
 let key=await crypto.subtle.importKey('raw',v,'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoded(salt),iterations:100000,hash:'SHA-512'},key,256))
}
function same(a,b){let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function book(db,owner){
 let row=await db.prepare(owner.startsWith('cust:')?'SELECT data FROM books WHERE owner=?':'SELECT data FROM ledgers WHERE owner=?').bind(owner.slice(5)).first()
 return row?JSON.parse(row.data):null
}
async function membership(db,owner,f,json){
 let {business,person,op,scope}=f
 let b=(await book(db,owner))?.wallets.find(w=>w.id===business&&w.firm)
 if(!b?.partners?.some(p=>p.id===person))return json({error:'Save the business and partner first.'},400)
 let args=[owner,business,person]
 if(op==='status')return json(await db.prepare('SELECT email,scope,expires,account IS NOT NULL AS active FROM membership WHERE owner=? AND business=? AND person=?').bind(...args).first()||{})
 if(op==='revoke'){await db.prepare('DELETE FROM membership WHERE owner=? AND business=? AND person=?').bind(...args).run();return json({ok:true})}
 let email=String(f.email||'').trim().toLowerCase()
 if(op!=='invite'||!emailOK(email)||!['own','summary'].includes(scope))return json({error:'Check the email and permissions.'},400)
 let token=rnd(),expires=Date.now()+172800000
 await db.prepare('INSERT INTO membership(owner,business,person,email,scope,digest,expires) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,business,person) DO UPDATE SET email=excluded.email,scope=excluded.scope,digest=excluded.digest,expires=excluded.expires,account=NULL').bind(...args,email,scope,await digest(token),expires).run()
 return json({token,expires})
}
function newCode(){return rnd().slice(0,40).toUpperCase().match(/.{5}/g).join('-')}
const codeHash=code=>digest('recovery:'+String(code).toUpperCase().replace(/[-\s]/g,''))
async function limited(db,id,now,limit){
 const bucket=await digest('reset|'+id+'|'+Math.floor(now/600000))
 let row=await db.prepare('INSERT INTO attempts(bucket,tally,ends) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET tally=tally+1 RETURNING tally').bind(bucket,now+600000).first()
 return row.tally>limit
}
async function customer(req,env,json){
 const db=env.DB,now=Date.now()
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('sec-fetch-site')==='cross-site')return json({},403)
 let f=await req.json(),{action,password,token,session}=f,email=String(f.email||'').toLowerCase().trim()
 let key=typeof session==='string'&&/^[a-f0-9]{64}$/.test(session)?await digest(session):''
 let s=key?await db.prepare('SELECT account,customers.generation AS generation,customers.google_sub IS NOT NULL AS linked FROM login_sessions JOIN customers ON customers.id=login_sessions.account AND customers.generation=login_sessions.generation WHERE hash=? AND expires>? AND customers.suspended=0').bind(key,now).first():null
 if(s&&['status','read','report','heartbeat'].includes(action)){
 await db.prepare('UPDATE login_sessions SET pulse=? WHERE hash=? AND (pulse IS NULL OR pulse<?)').bind(now,key,now-15000).run()
 await db.prepare('UPDATE customers SET last_seen=? WHERE id=? AND (last_seen IS NULL OR last_seen<?)').bind(now,s.account,now-30000).run()
}

if(action==='heartbeat')return s&&(!f.expectedAccount||s.account===f.expectedAccount)?json({ok:true}):json({},401)
if(action==='status')return json({signedIn:!!s,online:true,googleReady:!!env.GOOGLE_CLIENT_ID,account:s?.account})
 if(action==='google'||action==='connect-google'||action==='google-config')return googleLogin(env,f,json,key,s)
 if(action==='logout'){if(key)await db.prepare('DELETE FROM login_sessions WHERE hash=?').bind(key).run();return json({ok:true})}
 if(action==='reset'){
 const deny=()=>json({error:'Invalid email or recovery code. Codes are single-use.'},400)
 if(!emailOK(email)||typeof f.code!=='string'||!/^[A-Fa-f0-9]{40}$/.test(f.code.replace(/[-\s]/g,'')))return deny()
 if(typeof password!=='string'||password.length<12||password.length>128)return json({error:'Use 12–128 characters.'},400)
 if(await limited(db,'reset:'+email,now,6))return json({error:'Try again in 10 minutes.'},429)
 let oldHash=await codeHash(f.code)
 let account=await db.prepare('SELECT id FROM customers WHERE email=? AND recovery_hash=?').bind(email,oldHash).first()
 if(!account)return deny()
 let salt=rnd(),verifier=await derive(password,salt,env.PEPPER),recovery=newCode()
 let r=await db.prepare('UPDATE customers SET salt=?,verifier=?,recovery_hash=?,generation=generation+1 WHERE id=? AND recovery_hash=?').bind(salt,verifier,await codeHash(recovery),account.id,oldHash).run()
 if(!r.meta.changes)return deny()
 await db.prepare('DELETE FROM login_sessions WHERE account=? AND generation < (SELECT generation FROM customers WHERE id=?)').bind(account.id,account.id).run()
 return json({recovery})
}
if(action==='rotate'){
 if(!s||s.account!==f.expectedAccount)return json({},401)
 if(typeof password!=='string'||password.length<12||password.length>128)return json({error:'Enter your current password.'},400)
 if(await limited(db,'rotate:'+s.account,now,6))return json({error:'Try again in 10 minutes.'},429)
 let a=await db.prepare('SELECT salt,verifier FROM customers WHERE id=?').bind(s.account).first()
 if(!a||!same(a.verifier,await derive(password,a.salt,env.PEPPER)))return json({error:'Incorrect password.'},403)
 let recovery=newCode()
 let r=await db.prepare('UPDATE customers SET recovery_hash=? WHERE id=? AND generation=? AND verifier=?').bind(await codeHash(recovery),s.account,s.generation,a.verifier).run()
 return r.meta.changes?json({recovery}):json({},409)
}
if(['signup','join','login'].includes(action)){
 let recovery
 if(!emailOK(email)||typeof password!=='string'||password.length<12||password.length>128)return json({error:'Enter a valid email and a password of 12–128 characters.'},400)
 let bucket=await digest(email+'|'+Math.floor(now/600000))
 let count=await db.prepare('INSERT INTO attempts(bucket,tally,ends) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET tally=tally+1 RETURNING tally').bind(bucket,now+600000).first()
 if(count.tally>12)return json({error:'Please try again later.'},429)
 let join=action==='join',hash=join?await digest(String(token)):null
 if(join&&!await db.prepare('SELECT 1 FROM membership WHERE digest=? AND email=? AND account IS NULL AND expires>?').bind(hash,email,now).first())return json({error:'The link or email is incorrect or the invite expired.'},403)
 let a=await db.prepare('SELECT id,salt,verifier,generation,suspended FROM customers WHERE email=?').bind(email).first()
 if(!env.PEPPER)return json({error:'Service unavailable'},503)
 let salt=a?.salt||rnd(),verifier=await derive(password,salt,env.PEPPER)
 if((!a&&action==='login')||(a&&(action==='signup'||!same(a.verifier,verifier))))return json({error:'Check your email and password. Sign in if already registered.'},403)
 if(a?.suspended)return json({error:'Account suspended. Contact the site owner.'},403)
 if(!a){
 a={id:crypto.randomUUID(),generation:0};recovery=newCode()
 let r=await db.prepare('INSERT OR IGNORE INTO customers(id,email,salt,verifier,created,recovery_hash) VALUES(?,?,?,?,?,?)').bind(a.id,email,salt,verifier,now,await codeHash(recovery)).run()
 if(!r.meta.changes)return json({},409)
 }
 await db.prepare('DELETE FROM attempts WHERE bucket=?').bind(bucket).run()
 if(join){
 let r=await db.prepare('UPDATE membership SET account=? WHERE digest=? AND email=? AND account IS NULL AND expires>?').bind(a.id,hash,email,Date.now()).run()
 if(!r.meta.changes)return json({error:'Invitation no longer active.'},409)
 }
 let sessionKey=rnd()
 await db.prepare('DELETE FROM login_sessions WHERE expires<=? OR hash=?').bind(now,key).run()
 await db.prepare('DELETE FROM attempts WHERE ends<=?').bind(now).run()
 await db.prepare('INSERT INTO login_sessions(hash,account,expires,generation) VALUES(?,?,?,?)').bind(await digest(sessionKey),a.id,now+28800000,a.generation).run()
 return json({sessionKey,recovery,createdAccount:recovery?a.id:undefined})
 }
 if(!s)return json({error:'Sign in.'},401)
 let account=s.account;if(f.expectedAccount&&f.expectedAccount!==account)return json({},401)
if(['pushInfo','pushOn','pushOff','pushTest'].includes(action)&&f.expectedAccount===account)return pushSetup(env,'c:'+account,s.generation,f,json)
if(action==='invite')return membership(db,'cust:'+account,f,json)
 if(action==='read')return json({account,googleLinked:!!s.linked,googleReady:!!env.GOOGLE_CLIENT_ID,...(await db.prepare('SELECT revision,data FROM books WHERE owner=?').bind(account).first()||{revision:0})})
 if(action==='save'){
 let {data,revision}=f
 if(typeof data!=='string'||data.length>1400000||!Number.isSafeInteger(revision))return json({},413)
 let l=JSON.parse(data)
 if(!Array.isArray(l?.wallets)||!Array.isArray(l.tx)||l.demo)return json({},400)
 let r=await (revision?db.prepare('UPDATE books SET data=?,revision=revision+1 WHERE owner=? AND revision=?').bind(data,account,revision):db.prepare('INSERT OR IGNORE INTO books VALUES (?,1,?)').bind(account,data)).run()
 return json({ok:!!r.meta.changes},r.meta.changes?200:409)
 }
 if(action==='report'){
 let h=f.month||new Date(now+21600000).toISOString().slice(0,7)
 if(!/^\d{4}-(0[1-9]|1[012])$/.test(h))return json({},400)
 let grants=await db.prepare('SELECT owner,business,person,scope FROM membership WHERE account=?').bind(account).all(),reports=[],cache=new Map()
 for(let g of grants.results){
 if(!cache.has(g.owner))cache.set(g.owner,await book(db,g.owner))
 let l=cache.get(g.owner),b=l?.wallets.find(w=>w.id===g.business&&w.firm),p=b?.partners?.find(z=>z.id===g.person)
 if(p){let r=statement(b,p,l.tx,h,g.scope);reports.push(r)}
 }
 return json({reports})
 }
 return json({},404)
}
function b64part(str){return Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))}
async function googleProof(jwt,client){
 let [a,b,c,...rest]=jwt.split('.')
 if(rest.length||!c||jwt.length>8192)throw Error()
 const parse=x=>JSON.parse(new TextDecoder().decode(b64part(x)))
 let header=parse(a),data=parse(b),now=Date.now()/1000
 if(header.alg!=='RS256'||!header.kid||!['accounts.google.com','https://accounts.google.com'].includes(data.iss)||data.aud!==client||data.azp&&data.azp!==client||!Number.isFinite(data.exp)||data.exp<=now||!Number.isFinite(data.iat)||data.iat>now+60||!data.email_verified||data.email_verified!==true||!emailOK(data.email)||typeof data.sub!=='string'||!data.sub||typeof data.nonce!=='string')throw Error()
 let response=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'error',signal:AbortSignal.timeout(8000)})
 if(!response.ok)throw Error('Google key service unavailable')
 let jwks=await response.json()
 let k=jwks.keys.find(x=>x.kid===header.kid&&x.kty==='RSA'&&x.use==='sig')
 if(!k)throw Error()
 let key=await crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64part(c),encoded(a+'.'+b)))throw Error()
 return data
}
async function googleLogin(env,f,json,oldKey,s){
 const db=env.DB,now=Date.now(),client=env.GOOGLE_CLIENT_ID
 if(!client)return json({error:'Google sign-in is not enabled yet.'},503)
 if(f.action==='google-config'){
 let nonce=rnd()
 await db.prepare('DELETE FROM google_challenges WHERE expires<=?').bind(now).run()
 await db.prepare('INSERT INTO google_challenges VALUES(?,?)').bind(nonce,now+600000).run()
 return json({client,nonce})
 }
 if(typeof f.credential!=='string'||f.credential.length>8192)return json({error:'Please select your Google account again.'},400)
 let data
 try{data=await googleProof(f.credential,client)}catch{return json({error:'Google account verification failed.'},403)}
 let used=await db.prepare('DELETE FROM google_challenges WHERE nonce=? AND expires>?').bind(data.nonce,now).run()
 if(!used.meta.changes)return json({error:'Refresh and try again.'},403)
 let email=data.email.toLowerCase(),hash=f.token?await digest(String(f.token)):null
 if(hash&&!await db.prepare('SELECT 1 FROM membership WHERE digest=? AND email=? AND account IS NULL AND expires>?').bind(hash,email,now).first())return json({error:'Check your email and invitation.'},403)
 if(f.action==='connect-google'){
 if(!s||s.account!==f.expectedAccount||typeof f.password!=='string'||f.password.length>128)return json({},403)
 if(await limited(db,'link:'+s.account,now,6))return json({},429)
 let row=await db.prepare('SELECT email,salt,verifier FROM customers WHERE id=?').bind(s.account).first()
 if(!row||row.email!==email||!same(row.verifier,await derive(f.password,row.salt,env.PEPPER)))return json({},403)
 let update=await db.prepare('UPDATE OR IGNORE customers SET google_sub=? WHERE id=? AND generation=? AND google_sub IS NULL').bind(data.sub,s.account,s.generation).run()
 return update.meta.changes?json({ok:true}):json({},409)
 }
 let a=await db.prepare('SELECT id,email,generation,suspended FROM customers WHERE google_sub=?').bind(data.sub).first(),recovery
 if(a&&a.email!==email)return json({error:'Google email has changed.'},409)
 if(a?.suspended)return json({error:'Account suspended. Contact the site owner.'},403)
 if(!a){
 let id=crypto.randomUUID();recovery=newCode()
 let r=await db.prepare('INSERT OR IGNORE INTO customers(id,email,salt,verifier,created,recovery_hash,google_sub) VALUES(?,?,?,?,?,?,?)').bind(id,email,rnd(),rnd(),now,await codeHash(recovery),data.sub).run()
 if(!r.meta.changes)return json({error:'Account already exists. Sign in with your password, then open Settings and link Google.'},409)
 a={id,generation:0}
 }
 if(hash&&!((await db.prepare('UPDATE membership SET account=? WHERE digest=? AND email=? AND account IS NULL AND expires>?').bind(a.id,hash,email,Date.now()).run()).meta.changes))return json({},409)
 let sessionKey=rnd()
 await db.prepare('DELETE FROM login_sessions WHERE expires<=? OR hash=?').bind(now,oldKey).run()
 await db.prepare('INSERT INTO login_sessions(hash,account,expires,generation) VALUES(?,?,?,?)').bind(await digest(sessionKey),a.id,now+28800000,a.generation).run()
 return json({sessionKey,recovery,createdAccount:recovery?a.id:undefined})
}
