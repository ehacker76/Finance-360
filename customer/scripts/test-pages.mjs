import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {dress} from '../../design/dress.mjs'
const file=process.argv[2]||'app.html'
const nodes={}
const el={value:'',focus(){},elements:{namedItem:()=>({value:''})},classList:{toggle(){},add(){},remove(){}},addEventListener(){},querySelector(){return null},showModal(){},close(){}}
const ctx={innerWidth:390,assert,crypto,console,document:{...el,body:{...el,setAttribute(k,v){this[k]=v}},documentElement:{},querySelector:k=>nodes[k]??={...el}},window:el,modal:el,localStorage:{},setInterval(){},location:{pathname:'/app',search:''},setTimeout(){},clearTimeout(){},structuredClone,TextEncoder,TextDecoder,URL,scrollTo(){}}
let code=dress(fs.readFileSync(file,'utf8')).split('<script>').pop().split('</script>')[0]
code=code.slice(0,code.lastIndexOf('\nboot()'))
vm.runInNewContext(code+`
d=sample()
if(!d.wallets.length)d.wallets=[{name:'Cash',id:'cash',amount:0}]
for(let skin of [0,1,2])for(innerWidth of [390,1366])for(bn of [false,true])for(page=0;page<12;page++){localStorage.hfLoginTheme=String(skin);applySkin();assert.equal(document.body["data-skin"],skin);render();assert.ok($('main').innerHTML.length>200);assert(!/NaN|undefined<|Infinity/.test($('main').innerHTML),'Bad number or label '+page)}
let testRows=loans([[4,2000],[6,1000],[4,500],[3,400],[5,200]].map(([k,amount])=>({k,who:'Test',amount,date:today})))
let personTest=balancesByName(testRows)[0]
assert.equal(personTest.net,-130000)
assert.equal(personTest.sides.get(true).left,150000)
assert.equal(personTest.sides.get(false).left,20000)
assert.equal(sum([{k:3,amount:200},{k:4,amount:150}],net),-50)
assert.equal(cost({k:7,amount:250,share:100}),150)
assert.equal(inc({k:4,amount:150}),0)
d=fresh();d.demo=true;setup();assert(modal.innerHTML.includes("saveProfile"),"Profile setup must open");explainSafe();finder();themeMenu()
assert.equal(fresh().tx.length,0);d=fresh();page=0;render();assert(!$('main').innerHTML.includes("loanGrid"));assert(!$('main').innerHTML.includes("class=graph"))
`,ctx)
console.log('PASS',file,'12 sections in three themes, two widths and two languages, wallet and loan totals, clean starting ledger')

for(const [,script] of dress(fs.readFileSync('index.html','utf8')).matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script)
console.log('PASS index.html scripts parse')
