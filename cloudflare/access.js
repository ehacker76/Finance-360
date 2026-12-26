/** Checks the signed identity that Cloudflare Access adds to each request. Returns null unless everything matches. */
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const parse=s=>JSON.parse(new TextDecoder().decode(bytes(s)))
let cached={keys:[],until:0}
async function signingKey(team,kid){
 let find=()=>cached.keys.find(k=>k.kid===kid)
 if(cached.until<Date.now()||!find()){
  let r=await fetch(team+'/cdn-cgi/access/certs')
  if(!r.ok)return null
  cached={keys:(await r.json()).keys,until:Date.now()+3600000}
 }
 return find()
}
export async function visitor(req,env){
 try{
  let team=env.ACCESS_TEAM,aud=env.ACCESS_AUD,token=req.headers.get('cf-access-jwt-assertion')
  if(!team||!aud||!token)return null
  let [head,body,sign]=token.split('.'),{alg,kid}=parse(head),claims=parse(body),now=Date.now()/1000
  if(alg!=='RS256'||claims.iss!==team||![claims.aud].flat().includes(aud)||!(claims.exp>now)||claims.nbf>now+60||!claims.sub||!claims.email)return null
  let jwk=await signingKey(team,kid);if(!jwk)return null
  let key=await crypto.subtle.importKey('jwk',{kty:jwk.kty,n:jwk.n,e:jwk.e},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(sign),new TextEncoder().encode(head+'.'+body))?{id:claims.sub,email:claims.email.toLowerCase()}:null
 }catch{return null}
}
