const joinBytes=(...a)=>{let out=new Uint8Array(a.reduce((n,b)=>n+b.length,0)),i=0;for(let v of a){out.set(v,i);i+=v.length}return out}
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const to64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const rawPoint=j=>joinBytes([4],un64(j.x),un64(j.y))
async function expandPush(bytes,salt,info,length){
 let key=await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveBits'])
 return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8))
}
// Web Push single aes128gcm record per RFC 8291.
async function pushRecord(dev,message){
 let s=crypto.subtle,alg={name:'ECDH',namedCurve:'P-256'},client=un64(dev.p256dh)
 let peer=await s.importKey('raw',client,alg,false,[]),pair=await s.generateKey(alg,true,['deriveBits'])
 let point=new Uint8Array(await s.exportKey('raw',pair.publicKey)),salt=crypto.getRandomValues(new Uint8Array(16))
 let shared=await s.deriveBits({name:'ECDH',public:peer},pair.privateKey,256)
 let ikm=await expandPush(shared,un64(dev.auth),joinBytes(encoded('WebPush: info\0'),client,point),32)
 let cek=await expandPush(ikm,salt,encoded('Content-Encoding: aes128gcm\0'),16)
 let iv=await expandPush(ikm,salt,encoded('Content-Encoding: nonce\0'),12)
 let key=await s.importKey('raw',cek,'AES-GCM',false,['encrypt'])
 let payload=joinBytes(encoded(JSON.stringify(message)),[2])
 let ciphertext=await s.encrypt({name:'AES-GCM',iv},key,payload)
 return joinBytes(salt,[0,0,16,0,65],point,new Uint8Array(ciphertext))
}
async function deliver(env,dev,message){
 let jwk=JSON.parse(env.PUSH_SIGNING_KEY),alg={name:'ECDSA',namedCurve:'P-256'}
 let key=await crypto.subtle.importKey('jwk',jwk,alg,false,['sign'])
 let claims={aud:new URL(dev.endpoint).origin,exp:Math.floor(Date.now()/1000)+36000,sub:env.PUBLIC_URL||'https://hasib-partners.hasib-khan-4982.chatgpt.site/'}
 let jwt=to64(encoded(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+to64(encoded(JSON.stringify(claims)))
 let sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,encoded(jwt))
 let result=await fetch(dev.endpoint,{method:'POST',redirect:'manual',headers:{Authorization:'vapid t='+jwt+'.'+to64(sig)+', k='+to64(rawPoint(jwk)),TTL:message.test?'120':'14400','Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',Urgency:'normal'},body:await pushRecord(dev,message),signal:AbortSignal.timeout(9000)})
 await result.body?.cancel()
 return result.status
}
async function pushSetup(env,owner,generation,f,json){
 const db=env.DB,device=f.device||{},now=Date.now()
 if(!env.PUSH_SIGNING_KEY)return json({},503)
 let channel=await digest(String(device.endpoint||''))
 let d=await db.prepare('SELECT * FROM push_devices WHERE channel=? AND owner=? AND generation=?').bind(channel,owner,generation).first()
 if(f.action==='pushInfo')return json({key:to64(rawPoint(JSON.parse(env.PUSH_SIGNING_KEY))),enabled:!!d,details:!!d?.details})
 if(f.action==='pushOff'){
 await db.prepare('DELETE FROM push_devices WHERE channel=? AND owner=?').bind(channel,owner).run()
 return json({ok:true})
 }
 if(f.action==='pushTest'){
 if(!d||now-d.tested<30000)return json({},429)
 await db.prepare('UPDATE push_devices SET tested=? WHERE channel=?').bind(now,channel).run()
 let status=await deliver(env,d,{test:true,body:'Notifications are enabled on this device.'}).catch(()=>0)
 if(status===404||status===410)await db.prepare('DELETE FROM push_devices WHERE channel=?').bind(channel).run()
 return json({ok:status>=200&&status<300},status>=200&&status<300?200:502)
 }
 if(f.action!=='pushOn')return json({},400)
 try{
 let u=new URL(device.endpoint),{p256dh,auth}=device.keys
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.href!==device.endpoint||u.href.length>2048||!(/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname))||u.pathname.length<12||p256dh.length!==87||auth.length!==22||un64(auth).length!==16)throw Error()
 await crypto.subtle.importKey('raw',un64(p256dh),{name:'ECDH',namedCurve:'P-256'},false,[])
 }catch{return json({},400)}
 if(!d&&await limited(db,'push'+owner,now,10))return json({},429)
 await db.prepare('INSERT INTO push_devices(channel,owner,generation,endpoint,p256dh,auth,details) VALUES(?,?,?,?,?,?,?) ON CONFLICT(channel) DO UPDATE SET owner=excluded.owner,generation=excluded.generation,p256dh=excluded.p256dh,auth=excluded.auth,details=excluded.details').bind(channel,owner,generation,device.endpoint,device.keys.p256dh,device.keys.auth,+!!f.details).run()
 return json({ok:true})
}
function loanDigest(rows,today,tomorrow,details){
 let lines=[]
 for(let {x,out,left} of loans(rows)){
 if(!left)continue
 let contact=x.followDate===today,when=x.deadline===today?'due today':x.deadline===tomorrow?'due tomorrow':''
 if(!contact&&!when)continue
 let who=String(x.who).replace(/[\u0000-\u001f\u202a-\u202e]/g,' ').slice(0,42)
 let act=contact?({visit:'Visit',message:'Message',call:'Call'})[x.contact]||'Contact':''
 lines.push((act?act+' '+who+' · ':'')+(out?'Pay ':'Collect ')+'৳'+(left/100).toLocaleString('en-IN',{maximumFractionDigits:2})+(act?'':(out?' to ':' from ')+who)+(when?' · '+when:''))
 }
 if(!lines.length)return null
 return {day:today,body:details?lines.slice(0,4).join('\n')+(lines.length>4?'\n+'+(lines.length-4)+' more':''):'You have '+lines.length+' loan reminder'+(lines.length>1?'s':'')+'. Open to review.'}
}
async function processPush(env,json){
 const db=env.DB,now=Date.now(),local=new Date(now+21600000),day=local.toISOString().slice(0,10),tomorrow=new Date(now+108000000).toISOString().slice(0,10)
 if(local.getUTCHours()<9||local.getUTCHours()>=21)return json({state:'Outside delivery hours'})
 const devices=(await db.prepare('SELECT * FROM push_devices WHERE sent<? AND retry<=? LIMIT 6').bind(day,now).all()).results
 let failed=false
 for(let dev of devices){
 let claim=await db.prepare('UPDATE push_devices SET retry=? WHERE channel=? AND owner=? AND sent<? AND retry<=?').bind(now+90000,dev.channel,dev.owner,day,now).run()
 if(!claim.meta.changes)continue
 try{
 let row=dev.owner.startsWith('c:')?await db.prepare('SELECT b.data FROM customers c LEFT JOIN books b ON b.owner=c.id WHERE c.id=? AND c.suspended=0 AND c.generation=?').bind(dev.owner.slice(2),dev.generation).first():await db.prepare('SELECT data FROM ledgers WHERE owner=?').bind(dev.owner.slice(2)).first()
 let msg=row?.data&&loanDigest(JSON.parse(row.data).tx,day,tomorrow,dev.details)
 let status=!row?410:msg?await deliver(env,dev,msg):204
 if(status===404||status===410)await db.prepare('DELETE FROM push_devices WHERE channel=? AND owner=?').bind(dev.channel,dev.owner).run()
 else if(status>=200&&status<300)await db.prepare('UPDATE push_devices SET sent=?,retry=0 WHERE channel=? AND owner=?').bind(day,dev.channel,dev.owner).run()
 else failed=true
 }catch{failed=true}
 }
 let waiting=await db.prepare('SELECT 1 FROM push_devices WHERE sent<? AND retry>? LIMIT 1').bind(day,now).first()
 return json({state:devices.length===6?'Continue':failed||waiting?'Retry later':'Complete'})
}
