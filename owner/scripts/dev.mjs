import http from 'node:http'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
execFileSync('bash',['scripts/build.sh'])
const worker=(await import('../dist/server/index.js')).default
let db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
http.createServer(async(req,res)=>{
let body='';for await(let c of req)body+=c
let r=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method,body:body||undefined,headers:{...req.headers,'oai-authenticated-user-id':'test','oai-authenticated-user-email':'test@example.test'}}),{OWNER_CONTACT:'test@example.test',DB:{batch:async a=>a.map(q=>q.run()),prepare:s=>({first:()=>db.prepare(s).get(),bind:(...a)=>({first:()=>db.prepare(s).get(...a),all:()=>({results:db.prepare(s).all(...a)}),run:()=>({meta:db.prepare(s).run(...a)})})})}})
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(+(process.argv[process.argv.indexOf('--port')+1]||3000),'127.0.0.1')
