import worker from '../dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const DB={batch:async stmts=>stmts.map(q=>q.run()),prepare:s=>({first:()=>db.prepare(s).get(),bind:(...a)=>({first:()=>db.prepare(s).get(...a),all:()=>({results:db.prepare(s).all(...a)}),run:()=>({meta:db.prepare(s).run(...a)})})})}
const call=(user,path,body)=>worker.fetch(new Request('https://example.test/'+path,{headers:{...(user?{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.test'}:{}),'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)}),{DB})
let w={firm:'A',partners:[{name:'Mary',id:'p'},{name:'HiddenPartner',id:'q'}],splits:[{from:'0001-01',rates:{p:6000,q:4000}}]}
let l={wallets:[w,{firm:'HiddenFirm',partners:[]}],tx:[{k:0,amount:300,date:'2026-01-01',project:'A',note:'HiddenNote'},{k:1,amount:100,date:'2026-01-02',project:'A'},{k:2,amount:20,partner:'p',flow:13,project:'A',date:'2026-01-04'},{k:0,amount:10000,project:'HiddenFirm',date:'2026-01-02'},{name:'HiddenPersonal',k:1,amount:100,date:'2026-01-02'}]}
let save=async revision=>assert.equal((await call('owner','ledger',{revision,data:JSON.stringify(l)})).status,200)
await save(0)
assert.equal((await call('','ledger')).status,401)
assert.equal((await call('a','ledger')).status,403)
assert.equal((await call('a','ledger',{data:'{}',revision:1})).status,403)
let {code}=await (await call('a','register',{})).json()
let report=async user=>(await (await call(user,'statement?month=2026-01')).json()).reports
assert.deepEqual(await report('a'),[])
w.partners[0].access={scope:'own',code};await save(1)
let data=await report('a')
assert.equal(data.length,1);assert.doesNotMatch(JSON.stringify(data),/Hidden|income|expense|note|access|code/)
assert.equal(data[0].monthly[0].profit,120);assert.equal(data[0].monthly[0].taken,20)
await call('b','register',{});assert.deepEqual(await report('b'),[])
assert.equal((await call('b','verify',{code})).status,403)
w.partners[0].access.scope='summary';await save(2);assert.equal((await report('a'))[0].monthly[0].income,300)
delete w.partners[0].access;await save(3);assert.deepEqual(await report('a'),[])
console.log('PASS: owner, partner, unrelated account, anonymous, summary, revocation')
const env={DB,PEPPER:crypto.randomUUID()}
const api=async (action,extra={})=>{
 let r=await worker.fetch(new Request('https://example.test/partner-service',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...extra})}),env)
 return {status:r.status,...await r.json()}
}
let credentials={email:'a@example.test',password:crypto.randomUUID()}
let signed=await api('signup',credentials),session=signed.sessionKey
assert.ok(session)
assert.equal((await api('read',{session})).revision,0)
w.id='biz';await save(4)
let args={business:w.id,person:'p',email:credentials.email,scope:'own'}
let invite=await (await call('owner','invite',{...args,op:'invite'})).json()
assert.ok(invite.token)
assert.equal((await api('join',{...credentials,email:'other@example.test',token:invite.token})).status,403)
let joined=await api('join',{...credentials,token:invite.token,session})
assert.ok(joined.sessionKey);assert.equal((await api('read',{session})).status,401)
session=joined.sessionKey
assert.equal((await api('join',{...credentials,token:invite.token})).status,403)
let report1=await api('report',{session,month:'2026-01'})
assert.equal(report1.reports[0].monthly[0].profit,120)
assert.doesNotMatch(JSON.stringify(report1),/Hidden|income|expense|note|access|code/)
await call('owner','invite',{...args,op:'revoke'})
assert.deepEqual((await api('report',{session})).reports,[])
assert.ok((await api('save',{session,revision:0,data:JSON.stringify(l)})).ok)
let invite2=await api('invite',{session,...args,op:'invite',email:'b@example.test'})
let s2=(await api('join',{email:'b@example.test',password:crypto.randomUUID(),token:invite2.token})).sessionKey
assert.equal((await api('read',{session:s2})).revision,0)
assert.equal((await api('report',{session:s2})).reports.length,1)
assert.equal((await api('report',{session})).reports.length,0)
await api('logout',{session})
assert.equal((await api('read',{session})).status,401)
console.log('PASS: public signup, personal isolation, email matching, single use, customer and owner invites, revocation, session expiry on logout')
assert.ok(signed.recovery)
let c={email:'recovery@example.test',password:crypto.randomUUID()}
let u=await api('signup',c),v=await api('login',c),id=(await api('status',{session:u.sessionKey})).account
let rotate={session:u.sessionKey,expectedAccount:id,password:c.password}
assert.equal((await api('rotate',{...rotate,password:crypto.randomUUID()})).status,403)
let rot=await api('rotate',rotate)
assert.ok(rot.recovery)
let reset={email:c.email,code:rot.recovery,password:crypto.randomUUID()}
assert.equal((await api('reset',{...reset,code:u.recovery})).status,400)
assert.equal((await api('reset',{...reset,email:credentials.email})).status,400)
let changed=await api('reset',reset)
assert.ok(changed.recovery)
assert.equal((await api('reset',reset)).status,400)
for(let session of [v.sessionKey,u.sessionKey])assert.equal((await api('read',{session})).status,401)
assert.equal((await api('login',c)).status,403)
assert.ok((await api('login',reset)).sessionKey)
console.log('PASS: code rotation, wrong account, reuse, password change, invalidated sessions')
env.OWNER_CONTACT='owner@example.test'
const manage=async (path,who='owner',body,contact=who+'@example.test')=>worker.fetch(new Request('https://example.test/admin'+path,{method:body?'POST':'GET',headers:{'oai-authenticated-user-id':who,'oai-authenticated-user-email':contact,'content-type':'application/json','x-admin-action':'status','sec-fetch-site':'same-origin'},body:body?JSON.stringify(body):undefined}),env)
assert.equal((await manage('','other')).status,403)
assert.equal((await manage('')).status,200)
assert.equal((await manage('/accounts','other',null,'owner@example.test')).status,403)
assert.equal((await manage('/accounts','')).status,403)
let login1=await api('login',credentials),login2=await api('login',credentials)
for(let x of [login1,login2])assert.ok((await api('heartbeat',{session:x.sessionKey})).ok)
let active=await (await manage('/accounts?filter=online&q=a%40example.test')).json()
assert.equal(active.users.length,1);assert.equal(active.matched,1);assert.ok(active.counts.today>=2)
assert.deepEqual(Object.keys(active.users[0]).sort(),['created','email','id','last_seen','online','suspended','version'])
let {id:accountId,version}=active.users[0]
let op={id:accountId,version,suspended:true}
assert.equal((await manage('/accounts','other',op)).status,403)
assert.equal((await manage('/accounts','owner',op)).status,200)
assert.equal((await manage('/accounts','owner',op)).status,409)
assert.equal((await api('login',credentials)).status,403)
for(let x of [login1,login2])assert.equal((await api('read',{session:x.sessionKey})).status,401)
let suspended=await (await manage('/accounts?filter=blocked')).json()
assert.equal(suspended.users[0].online,0)
assert.equal((await manage('/accounts','owner',{...op,version:version+1,suspended:false})).status,200)
assert.equal((await api('read',{session:login1.sessionKey})).status,401)
let newLogin=await api('login',credentials)
assert.equal((await api('read',{session:newLogin.sessionKey})).revision,1)
assert.equal(db.prepare('SELECT count(*) n FROM account_actions').get().n,2)
console.log('PASS: owner pin, denied anonymous and wrong owner, minimum columns, unique online, suspend, concurrent changes, activation, preserved books')
const {generateKeyPairSync,createECDH,randomBytes,createDecipheriv,hkdfSync,verify}=await import('node:crypto')
const signing=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
env.PUSH_SIGNING_KEY=JSON.stringify(signing.privateKey.export({format:'jwk'}))
const receiver=createECDH('prime256v1'),point=receiver.generateKeys(),auth=randomBytes(16)
const device={endpoint:'https://fcm.googleapis.com/fcm/send/example-device',keys:{p256dh:point.toString('base64url'),auth:auth.toString('base64url')}}
const pushArgs={device,session:newLogin.sessionKey,expectedAccount:accountId,details:true}
assert.equal((await api('pushOn',{...pushArgs,expectedAccount:'unrelated'})).status,401)
assert.equal((await api('pushOn',{...pushArgs,device:{...device,endpoint:'https://example.test/device'}})).status,400)
assert.ok((await api('pushOn',pushArgs)).ok)
assert.equal((await api('pushInfo',pushArgs)).enabled,true)
const sent=[],originalFetch=globalThis.fetch,clock=Date.now
globalThis.fetch=async(url,{headers,body})=>{
 assert.equal(url,device.endpoint)
 const [h,c,sig]=headers.Authorization.slice(8).split(',')[0].split('.')
 assert(verify('sha256',Buffer.from(h+'.'+c),{key:signing.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))
 let salt=body.slice(0,16),server=body.slice(21,86)
 const exp=(key,salt,info,n)=>Buffer.from(hkdfSync('sha256',key,salt,info,n))
 const ikm=exp(receiver.computeSecret(server),auth,Buffer.concat([Buffer.from('WebPush: info\0'),point,server]),32)
 let cipher=createDecipheriv('aes-128-gcm',exp(ikm,salt,'Content-Encoding: aes128gcm\0',16),exp(ikm,salt,'Content-Encoding: nonce\0',12))
 cipher.setAuthTag(body.slice(-16))
 sent.push(JSON.parse(Buffer.concat([cipher.update(body.slice(86,-16)),cipher.final()]).subarray(0,-1).toString()))
 return new Response(null,{status:201})
}
assert.equal((await api('pushTest',pushArgs)).status,200)
assert(sent[0].test)
const day='2026-12-26',sampleDebt=(k,amount,who)=>({k,amount,who,date:'2026-12-20',deadline:'2026-12-27',followDate:day,contact:'call'})
db.prepare('UPDATE books SET data=? WHERE owner=?').run(JSON.stringify({tx:[sampleDebt(3,500,'Test A'),sampleDebt(5,150,'Test A'),sampleDebt(4,300,'Test B'),sampleDebt(3,10,'Settled'),sampleDebt(5,10,'Settled')]}),accountId)
Date.now=()=>Date.parse(day+'T03:01:00Z')
const dispatch=()=>worker.fetch(new Request('https://example.test/reminder-delivery',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),env)
assert.equal((await (await dispatch()).json()).state,'Complete')
await dispatch()
assert.equal(sent.length,2)
assert.match(sent[1].body,/Call Test A · Collect ৳350 · due tomorrow/)
assert.match(sent[1].body,/Call Test B · Pay ৳300/)
assert(!sent[1].body.includes('Settled'))
Date.now=clock;assert.ok((await api('pushOn',{...pushArgs,details:false})).ok)
Date.now=()=>Date.parse('2026-12-27T03:05:00Z')
await dispatch()
assert.equal(sent[2].body,'You have 2 loan reminders. Open to review.')
Date.now=clock;assert.ok((await api('pushOff',pushArgs)).ok)
assert.equal((await api('pushInfo',pushArgs)).enabled,false)
globalThis.fetch=originalFetch;Date.now=clock
console.log('PASS: Web Push consent, VAPID, encrypted payload, partial payments, follow-up, no duplicates, hidden details, unsubscribe')
// Verify the normal sign-in path with a test issuer. No real Google user or network.
{
 const {sign}=await import('node:crypto')
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
 const kid='test-issuer'
 env.GOOGLE_CLIENT_ID='demo.apps.googleusercontent.com'
 globalThis.fetch=async url=>{
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({keys:[{...publicKey.export({format:'jwk'}),use:'sig',kid}]})
 }
 const part=v=>Buffer.from(JSON.stringify(v)).toString('base64url')
 async function identity(email,sub){
  const {client,nonce}=await api('google-config'),iat=Math.floor(Date.now()/1000)
  const data=part({alg:'RS256',kid})+'.'+part({aud:client,iss:'https://accounts.google.com',email,email_verified:true,sub,nonce,iat,exp:iat+300})
  return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
 }
 const email='google@example.test',credential=await identity(email,'google-user')
 const first=await api('google',{credential})
 assert.ok(first.recovery&&first.sessionKey)
 const book=await api('read',{session:first.sessionKey})
 assert.equal(book.revision,0);assert.equal(book.googleLinked,true)
 assert.equal((await api('google',{credential})).status,403)
 const again=await api('google',{credential:await identity(email,'google-user')})
 assert.equal((await api('read',{session:again.sessionKey})).account,book.account)
 let existing={email:'link@example.test',password:crypto.randomUUID()}
 let initial=await api('signup',existing)
 assert.equal((await api('read',{session:initial.sessionKey})).googleLinked,false)
 assert.equal((await api('google',{credential:await identity(existing.email,'link-user')})).status,409)
 assert.ok((await api('connect-google',{session:initial.sessionKey,password:existing.password,expectedAccount:initial.createdAccount,credential:await identity(existing.email,'link-user')})).ok)
 const linked=await api('google',{credential:await identity(existing.email,'link-user')})
 assert.equal((await api('read',{session:linked.sessionKey})).account,initial.createdAccount)
 globalThis.fetch=originalFetch
 console.log('PASS: simulated Google first sign-in, clean account, single-use challenge, repeat sign-in, explicit password linking')
}
