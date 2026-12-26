const fontFiles=/*FONTS*/{}
const html=/*HTML*/""
const app=/*APP*/""
const target='https://hasib-finance-360.hasib-khan-4982.chatgpt.site'
export default {async fetch(req,env){
const url=new URL(req.url),headers={'cache-control':'no-store','referrer-policy':'strict-origin','cross-origin-opener-policy':'same-origin-allow-popups','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; worker-src 'self'; manifest-src 'self'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
const respond=(x,status=200,cookie)=>Response.json(x,{status,headers:{...headers,...(cookie?{'set-cookie':cookie}:{})}})
let path=url.pathname
if(path==='/sw.js')return new Response("self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))\nself.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))\nself.addEventListener('push',e=>e.waitUntil((async()=>{\n let m=e.data?.json()||{}\n if(!m.test&&m.day!==new Date(Date.now()+21600000).toISOString().slice(0,10))return\n await self.registration.showNotification(m.test?'Finance 360\u00b0':'Loan reminders',{body:m.body||'Open Finance 360° to review.',tag:m.test?'hf-test':'hf-loans',icon:'/icon.svg'})\n})()))\nself.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow('/?loans=1'))})\n",{headers:{'content-type':'application/javascript','cache-control':'no-cache'}})
if(fontFiles[path])return new Response(Uint8Array.from(atob(fontFiles[path]),c=>c.charCodeAt(0)),{headers:{'content-type':'font/woff2','cache-control':'public, max-age=31536000, immutable'}})
if(path==='/icon.svg')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#3a2578"/><path stroke="#fff" stroke-width="11" stroke-linecap="round" d="M29 70V54M50 70V41M71 70V28"/></svg>',{headers:{'Content-Type':'image/svg+xml'}})
if(path==='/manifest.webmanifest')return Response.json({name:'Finance 360°',short_name:'Finance 360°',display:'standalone',start_url:'/',theme_color:'#3a2578',background_color:'#f3f1f8',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml'}]})
if(path==='/demo')return new Response(app,{headers:{...headers,'content-type':'text/html;charset=utf-8','content-security-policy':"default-src 'none'; font-src 'self'; img-src data: 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"}})
if(url.pathname!='/api')return new Response(url.pathname==='/app'?app:html,{headers:{...headers,'content-type':'text/html;charset=utf-8'}})
if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('sec-fetch-site')==='cross-site'||Number(req.headers.get('content-length'))>2000000)return respond({},403)
try{
let {action,device,details,email,password,token,credential,code,month,expectedAccount,data,revision,business,person,scope,op}=await req.json()
if(!['pushInfo','pushOn','pushOff','pushTest','heartbeat','status','login','logout','join','report','signup','read','save','invite','reset','rotate','google','connect-google','google-config'].includes(action))return respond({},400)
let session=req.headers.get('cookie')?.match(/(?:^|; *)__Host-hf360=([a-f0-9]{64})(?:;|$)/)?.[1]
let resp=await (env.OWNER?env.OWNER.fetch.bind(env.OWNER):fetch)(target+'/partner-service',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+env.OWNER_SERVICE},body:JSON.stringify({action,device,details,email,password,token,credential,code,session,month,expectedAccount,data,revision,business,person,scope,op})})
if(!resp.headers.get('content-type')?.includes('application/json'))return respond({error:'Service unavailable'},503)
let {sessionKey,...body}=await resp.json()
let cookie=sessionKey||action==='logout'||(action==='reset'&&resp.ok)?'__Host-hf360='+(sessionKey||'')+'; Secure; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(sessionKey?28800:0):null
return respond(body,resp.status,cookie)
}catch{return respond({error:'Service unavailable'},503)}
}}
