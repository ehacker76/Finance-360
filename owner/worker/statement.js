function statement(b,p,tx,h,scope){
let a=tx.filter(x=>x.project===b.firm&&x.date.slice(0,7)<=h)
let months=[...new Set([...a.map(x=>x.date.slice(0,7)),h])].sort()
let monthly=months.map(month=>{
let rows=a.filter(x=>x.date.slice(0,7)===month),v=allocation(b,rows).find(y=>y.id===p.id)
let record={month,share:(sharesAt(b,month)[p.id]||0)/100,capital:v.capital/100,profit:v.earned/100,taken:v.taken/100}
if(scope==='summary'){record.income=sum(rows,inc);record.expense=sum(rows,cost)}
return record
})
let history=a.filter(x=>x.partner===p.id&&[12,13].includes(x.flow)).map(x=>({date:x.date,flow:x.flow,amount:x.amount})).sort((a,b)=>b.date.localeCompare(a.date))
return {business:b.firm,name:p.name,through:h,monthly,history}
}
