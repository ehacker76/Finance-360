import assert from 'node:assert/strict'
import {visitor} from './access.js'
const b=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url'),alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])}
const good=await crypto.subtle.generateKey(alg,true,['sign','verify']),evil=await crypto.subtle.generateKey(alg,true,['sign','verify'])
globalThis.fetch=async()=>Response.json({keys:[{...await crypto.subtle.exportKey('jwk',good.publicKey),kid:'k'}]})
const env={ACCESS_TEAM:'https://t.cloudflareaccess.com',ACCESS_AUD:'app'},now=Math.floor(Date.now()/1000),claims={iss:env.ACCESS_TEAM,aud:['app'],exp:now+60,sub:'1',email:'Me@x.test'}
async function ask(c={},{key=good,head={},e=env}={}){let s=b({alg:'RS256',kid:'k',...head})+'.'+b({...claims,...c});let sig=await crypto.subtle.sign(alg.name,key.privateKey,Buffer.from(s));return visitor(new Request('https://x',{headers:{'cf-access-jwt-assertion':s+'.'+Buffer.from(sig).toString('base64url')}}),e)}
assert.deepEqual(await ask(),{id:'1',email:'me@x.test'})
for(const bad of [ask({exp:now-1}),ask({aud:['other']}),ask({iss:'https://evil.test'}),ask({},{key:evil}),ask({},{head:{alg:'none'}}),ask({},{head:{kid:'z'}}),ask({},{e:{}}),visitor(new Request('https://x'),env)])assert.equal(await bad,null)
console.log('PASS: Access identity accepted only when signed, current and for this app')
