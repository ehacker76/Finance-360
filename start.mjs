/** Single-user development server. Never expose to a network. */
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('.',import.meta.url))
process.chdir(root)
fs.mkdirSync('data',{recursive:true})
const db=new DatabaseSync('data/finance.sqlite')
function atomic(fn){
 db.exec('BEGIN IMMEDIATE')
 try {const result=fn(); db.exec('COMMIT');return result}
 catch(err){db.exec('ROLLBACK');throw err}
}
const migrations=fs.readdirSync('owner/drizzle').filter(f=>f.endsWith('.sql')).sort()
atomic(()=>{
 const applied=db.prepare('PRAGMA user_version').get().user_version
 if(applied>migrations.length)throw Error('Database requires a newer version')
 for(const f of migrations.slice(applied))db.exec(fs.readFileSync('owner/drizzle/'+f,'utf8'))
 db.exec('PRAGMA user_version='+migrations.length)
})
if(process.argv.includes('--init')){db.close();process.exit(0)}
const DB={
 prepare(sql){
  const statement=db.prepare(sql)
  function bind(...args){
   return {bind,first:()=>statement.get(...args)??null,all:()=>({results:statement.all(...args)}),run:()=>({meta:statement.run(...args)})}
  }
  return bind()
 },
 batch:list=>atomic(()=>list.map(q=>q.run()))
}
if(!fs.existsSync('data/pepper'))fs.writeFileSync('data/pepper',randomBytes(48).toString('hex'),{mode:0o600,flag:'wx'})
const env={DB,PEPPER:fs.readFileSync('data/pepper','utf8'),OWNER_CONTACT:'owner@local.invalid'}
async function build(folder){
 process.chdir(resolve(root,folder))
 fs.mkdirSync('dist/server',{recursive:true})
 await import(pathToFileURL(resolve('scripts/embed.mjs')))
 const {default:worker}=await import(pathToFileURL(resolve('dist/server/index.js')))
 process.chdir(root)
 return worker
}
const owner=await build('owner'),customer=await build('customer')
const local='http://127.0.0.1:3600'
globalThis.fetch=async (url,options)=>{
 if(url!=='https://hasib-finance-360.hasib-khan-4982.chatgpt.site/partner-service')throw Error('Remote services disabled locally')
 return owner.fetch(new Request('http://localhost/partner-service',options),env)
}
async function serve(port,privateApp){
 const host='127.0.0.1:'+port,origin='http://'+host
 const server=createServer(async(req,res)=>{
  const reject=status=>{res.writeHead(status);res.end()}
  try{
   if(req.headers.host!==host||!['GET','POST'].includes(req.method)||!/^\/(?![\/\\])/.test(req.url))return reject(403)
   if(req.headers.origin&&req.headers.origin!==origin)return reject(403)
   if(req.method==='POST'&&req.headers.origin!==origin)return reject(403)
   if(['cross-site','same-site'].includes(req.headers['sec-fetch-site'])&&req.headers['sec-fetch-mode']!=='navigate')return reject(403)
   const url=new URL(req.url,origin)
   if(url.origin!==origin||['/partner-service','/reminder-delivery'].includes(url.pathname))return reject(403)
   const headers=new Headers({'content-type':req.headers['content-type']||'','sec-fetch-site':'same-origin'})
   if(privateApp){
    if(req.headers['x-admin-action'])headers.set('x-admin-action',req.headers['x-admin-action'])
    headers.set('oai-authenticated-user-id','local-owner')
    headers.set('oai-authenticated-user-email',env.OWNER_CONTACT)
   }else headers.set('cookie',(req.headers.cookie||'').replaceAll('hfLocal=','__Host-hf360='))
   let size=0,chunks=[]
   for await(const chunk of req){size+=chunk.length;if(size>2000000)return reject(413);chunks.push(chunk)}
   const request=new Request(url,{headers,method:req.method,body:req.method==='POST'?Buffer.concat(chunks):undefined})
   const reply=privateApp?await owner.fetch(request,env):await customer.fetch(request,{OWNER_SERVICE:'local'})
   const out=Object.fromEntries(reply.headers)
   if(out['set-cookie'])out['set-cookie']=out['set-cookie'].replace('__Host-hf360=','hfLocal=').replace('; Secure;',';')
   out['x-frame-options']='DENY'
   const content=out['content-type']?.includes('text/html')?(await reply.text()).replaceAll('https://hasib-partners.hasib-khan-4982.chatgpt.site',local):Buffer.from(await reply.arrayBuffer())
   res.writeHead(reply.status,out);res.end(content)
  }catch(e){console.error(e.name);reject(500)}
 })
 await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
}
await serve(3600,false)
await serve(3601,true)
console.log('Customer '+local+'\nLocal owner http://127.0.0.1:3601/\nLocal admin http://127.0.0.1:3601/admin\nLocal test only. Stop with Ctrl+C.')
if(process.argv.includes('--open')&&process.platform==='win32')spawn('cmd.exe',['/c','start',local])
