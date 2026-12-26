/** Owner service on Cloudflare. Public requests need Cloudflare Access; customers reach it only through CustomerGate. */
import {WorkerEntrypoint} from 'cloudflare:workers'
import app from '../owner/dist/server/index.js'
import {visitor} from './access.js'
const oldHost='https://hasib-partners.hasib-khan-4982.chatgpt.site'
export default {
 async fetch(req,env){
  let who=await visitor(req,env)
  if(!who||who.email!==env.OWNER_CONTACT||['/partner-service','/reminder-delivery'].includes(new URL(req.url).pathname))return new Response('Owner access required',{status:403})
  let headers=new Headers([...req.headers].filter(([k])=>!k.startsWith('oai-')))
  headers.set('oai-authenticated-user-id',who.id);headers.set('oai-authenticated-user-email',who.email)
  let reply=await app.fetch(new Request(req,{headers}),env)
  if(!reply.headers.get('content-type')?.includes('text/html'))return reply
  return new Response((await reply.text()).replaceAll(oldHost,env.PUBLIC_URL),reply)
 },
 /** 09:00 Dhaka, then every ten minutes for an hour to retry failed deliveries. */
 async scheduled(event,env){
  for(let i=0;i<4;i++){
   let r=await app.fetch(new Request('https://internal/reminder-delivery',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),env)
   if((await r.json()).state!=='Continue')break
  }
 }
}
/** Reachable only through the customer service's private binding. */
export class CustomerGate extends WorkerEntrypoint{
 async fetch(req){
  if(new URL(req.url).pathname!=='/partner-service')return Response.json({},{status:403})
  return app.fetch(new Request(req,{headers:{'content-type':'application/json'}}),this.env)
 }
}
