import {dress,fonts} from '../../design/dress.mjs'
import fs from 'node:fs'
let app=dress(fs.readFileSync('index.html','utf8')),stmt=fs.readFileSync('worker/statement.js','utf8')
let shared=app.slice(app.indexOf('function loans('),app.indexOf('function follow('))+';'+fs.readFileSync('worker/push.js','utf8')+';'+fs.readFileSync('worker/admin.js','utf8')+';'+fs.readFileSync('worker/customers.js','utf8')+';'+ 'const sum=(a,f=x=>x.amount)=>a.reduce((n,x)=>n+(+f(x)||0),0),cost=x=>x.k===1?x.amount:x.k===7?x.amount-x.share:0,inc=x=>x.k===0?x.amount:0;\n'+app.slice(app.indexOf('const sharesAt='),app.indexOf('function managePartners()'))+stmt
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker/index.js','utf8').replace('/*FONTS*/{}',fonts).replace('/*SHARED*/',()=>shared).replace('/*ADMIN*/""',()=>JSON.stringify(dress(fs.readFileSync('admin.html','utf8')))).replace('/*HTML*/""',()=>JSON.stringify(app.replace('/*STATEMENT*/',()=>stmt))))
