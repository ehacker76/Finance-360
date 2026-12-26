/* Shared dashboard interface: overview, charts, search and appearance. Reads the ledger, never changes it. */
const uiIcons={search:'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5',palette:'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.7-1.5.3-3 2-3H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10zM7.5 12h.1M10 7.5h.1M15 7.5h.1',next:'M9 6l6 6-6 6',prev:'M15 6l-6 6 6 6',up:'M4 17l6-6 4 4 6-8M15 7h5v5',down:'M4 7l6 6 4-4 6 8M15 17h5v-5'}
for(const k in uiIcons){icons.push(uiIcons[k]);uiIcons[k]=icons.length-1}

const secret=v=>hidden?'••••••':money(v)
const catName=c=>{if(!bn)return c;for(const list of Object.values(sources)){let hit=list.find(x=>x[0]===c);if(hit)return hit[1]}return c}
const dayGap=x=>Math.round((Date.parse(x)-Date.parse(today))/86400000)
const whenText=x=>{let n=dayGap(x);return n===0?t('Today','আজ'):n===1?t('Tomorrow','আগামীকাল'):n===-1?t('Yesterday','গতকাল'):n<0?digits(-n)+t(' days late',' দিন দেরি'):t('In '+n+' days',n+' দিন পর')}

/* Same-length comparison: a month in progress is compared with the same days of the month before. */
function lastMonthRows(){
 let rows=period(shift(m,-1))
 return m===current?rows.filter(x=>x.date.slice(8)<=today.slice(8)):rows
}
function versus(now,f){
 let before=sum(lastMonthRows(),f)
 if(!before)return m===current?t('So far this month','এই মাসে এখন পর্যন্ত'):t('Nothing to compare last month','গত মাসে তুলনার কিছু নেই')
 let pct=Math.round((now-before)*100/before),good=(pct<=0)===(f===cost)||pct===0
 return `<b class="${good?'pos':'neg'}">${pct===0?t('Same','সমান'):digits(Math.abs(pct))+'% '+(pct>0?t('more','বেশি'):t('less','কম'))}</b> `+(m===current?t('than this point last month','গত মাসের এই সময়ের চেয়ে'):t('than the month before','আগের মাসের চেয়ে'))
}

function noteCard(v){
 let last=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),days=last-(+today.slice(-2))+1
 let safe=''
 if(m===current&&!v.free)safe=`<div><strong>${t('No money to spend yet','খরচ করার মতো টাকা নেই এখনও')}</strong><small>${t('Add income to see a safe daily amount','আয় যোগ করলে প্রতিদিনের নিরাপদ খরচ দেখাবে')}</small></div>`
 else if(m===current)safe=v.free>0
  ?`<div><small>${t('Safe to spend each day','প্রতিদিন নিরাপদে খরচ করা যায়')}</small><strong>${secret(Math.floor(v.free/days))}</strong><small>${t('until '+date(m+'-'+last),date(m+'-'+last)+' পর্যন্ত')}</small></div>`
  :`<div><small>${t('Nothing left to spend safely','নিরাপদে খরচ করার মতো কিছু নেই')}</small><strong>${t('Short by ','ঘাটতি ')+secret(-v.free)}</strong></div>`
 else safe=`<div><small>${t('Left after commitments','সব দায় বাদে থাকে')}</small><strong>${secret(v.free)}</strong></div>`
 return `<section class=note>${rosette()}<div class=noteTop>${m===current?t('Total balance','মোট ব্যালেন্স'):t('Balance at the end of ','শেষ ব্যালেন্স, ')+monthName(m)}<button class=icon aria-pressed="${hidden}" aria-label="${hidden?t('Show amounts','টাকার অঙ্ক দেখাও'):t('Hide amounts','টাকার অঙ্ক লুকাও')}" onclick="hidden=!hidden;render()">${ic(26,20)}</button></div><div class=noteSum>${secret(v.bal)}</div><div class=safe>${safe}${btn(t('See how','হিসাব দেখো'),'explainSafe()','')}</div></section>`
}
let safeParts={}
function explainSafe(){
 let v=safeParts,days=new Date(+m.slice(0,4),+m.slice(5),0).getDate()-(+today.slice(-2))+1
 pop(t('What you can safely spend','নিরাপদে কত খরচ করা যায়'),`<p>${t('Your balance, less money that already has a job.','ব্যালেন্স থেকে যে টাকার কাজ আগেই ঠিক করা, তা বাদ।')}</p><div class=sums>${line(t('Total balance','মোট ব্যালেন্স'),v.bal)}${line(t('Saved for goals','লক্ষ্যের জন্য জমা'),-v.reserve)}${line(t('Unpaid bills this month','এই মাসের বাকি বিল'),-v.pending)}${line(t('Borrowed, still to repay','ধার, এখনও শোধ বাকি'),-v.debt)}${line(t('Left after commitments','সব দায় বাদে থাকে'),v.free)}</div>${m===current&&v.free>0?`<p>${t(`Shared over ${days} remaining days, that is ${money(Math.floor(v.free/days))} a day.`,`বাকি ${days} দিনে ভাগ করলে প্রতিদিন ${money(Math.floor(v.free/days))}।`)}</p>`:''}`)
}

function monthCard({income,spent,saved}){
 let top=Math.max(income,spent)||1
 return `<section class="box month">${head(monthName(m))}<dl><div><dt>${kind(0)}</dt><dd class=pos>${secret(income)}</dd><small>${versus(income,inc)}</small></div><div><dt>${kind(1)}</dt><dd class=neg>${secret(spent)}</dd><small>${versus(spent,cost)}</small></div></dl>`+
 (income||spent?`<div class=split aria-hidden=true><i style="flex:${Math.min(spent,income||spent)/top};background:var(--r)"></i>${saved>0?`<i style="flex:${saved/top};background:var(--in)"></i>`:''}</div><small>${!income?t('No income recorded yet','এখনও আয় যোগ হয়নি'):saved>=0?t(`You kept ${secret(saved)}, ${Math.round(saved*100/income)}% of income`,`${secret(saved)} জমেছে, আয়ের ${Math.round(saved*100/income)}%`):t(`You spent ${secret(-saved)} more than you earned`,`আয়ের চেয়ে ${secret(-saved)} বেশি খরচ`)}</small>`:'')+'</section>'
}

function purse(){
 return `<div class=purse>${d.wallets.map(w=>`<button onclick="edit('wallets','${esc(w.id)}')"><span>${w.firm?ic(8,16)+' '+esc(w.firm):esc(w.name)}</span><b class="${balance(w,m)<0?'neg':''}">${secret(balance(w,m))}</b></button>`).join('')}<button class=addWallet onclick="edit('wallets')">${ic(12)}${t('Add wallet','ওয়ালেট যোগ')}</button></div>`
}

/* Plain-language observations, most urgent first. Each one opens the page where it can be acted on. */
let hintCats=[]
function hints(a,income,spent){
 let out=[],before=lastMonthRows()
 for(let b of d.budgets){
  let v=sum(a.filter(x=>x.cat===b.name),cost)
  if(b.amount&&v>b.amount)out.push([3,'down',t(`${catName(b.name)} is ${money(v-b.amount)} over its limit`,`${catName(b.name)}: সীমার চেয়ে ${money(v-b.amount)} বেশি`),'go(4)'])
  else if(b.amount&&m===current&&v>=b.amount*.8)out.push([2,'down',t(`${catName(b.name)} has ${money(b.amount-v)} left this month`,`${catName(b.name)}: এই মাসে আর ${money(b.amount-v)} বাকি`),'go(4)',(b.amount-v)/b.amount])
 }
 let near=out.filter(x=>x[0]===2).sort((x,y)=>x[4]-y[4]).slice(1);out=out.filter(x=>!near.includes(x))
 let moves=group(a,x=>x.cat,cost).map(x=>({...x,was:sum(before.filter(y=>y.cat===x.name),cost)})).filter(x=>x.was>0&&Math.abs(x.amount-x.was)>=500).sort((x,y)=>Math.abs(y.amount-y.was)-Math.abs(x.amount-x.was))
 hintCats=moves.map(x=>x.name)
 if(moves[0]){
  let x=moves[0],more=x.amount>x.was,gap=money(Math.abs(x.amount-x.was))
  out.push([1,more?'up':'down',t(`${catName(x.name)}: ${gap} ${more?'more':'less'} than last month`,`${catName(x.name)}: গত মাসের চেয়ে ${gap} ${more?'বেশি':'কম'}`),'openCategory(hintCats[0])'])
 }
 let big=[...a].filter(x=>cost(x)>0).sort((x,y)=>cost(y)-cost(x))[0]
 if(big&&a.filter(x=>cost(x)>0).length>2&&cost(big)/spent>=.25)out.push([0,'up',t(`${big.name||catName(big.cat)} was your biggest cost, ${Math.round(cost(big)*100/spent)}% of spending`,`সবচেয়ে বড় খরচ ${big.name||catName(big.cat)}, মোট খরচের ${Math.round(cost(big)*100/spent)}%`),`edit('tx','${esc(big.id)}')`])
 out=out.sort((x,y)=>y[0]-x[0]).slice(0,3)
 return out.length&&!hidden?`<section class="box space">${head(t('Worth knowing','জেনে রাখো'))}<div class=hints>${out.map(([,icon,text,fn])=>`<button onclick="${fn}"><span class="${icon==='up'?'blue':'neg'}">${ic(uiIcons[icon])}</span><span>${esc(text)}</span>${ic(uiIcons.next,18)}</button>`).join('')}</div></section>`:''
}
function openCategory(name){go(1);$('#query').value=name;filterTx()}

function chart(){
 let months=Array.from({length:range},(_,i)=>shift(m,i+1-range)),data=months.map(h=>[sum(period(h),inc),sum(period(h),cost)]),top=Math.max(1,...data.flat())
 let say=(h,v)=>`<b>${monthName(h)}</b><span>${kind(0)} <b>${secret(v[0])}</b></span><span>${kind(1)} <b>${secret(v[1])}</b></span><span>${t('Kept','জমা')} <b>${secret(v[0]-v[1])}</b></span>`
 return `<div class=plot>${months.map((h,i)=>`<button aria-pressed="${h===m}" aria-label="${esc(monthName(h)+', '+kind(0)+' '+secret(data[i][0])+', '+kind(1)+' '+secret(data[i][1]))}" onclick="changeMonth('${h}')" onpointerenter="readMonth(this)" onfocus="readMonth(this)" data-say="${esc(say(h,data[i]))}"><span><i class=in style="height:${data[i][0]/top*100}%"></i><i class=out style="height:${data[i][1]/top*100}%"></i></span>${date(h+'-01',{month:range>6&&innerWidth<600?'narrow':'short'})}</button>`).join('')}</div><div class=readout id=readout>${say(m,data[range-1])}</div>`
}
function readMonth(el){$('#readout').innerHTML=el.dataset.say}
function cashFlow(){
 return '<section class="box flow">'+(head(t('Cash flow','আয় ও খরচ'),`<select class="auto pill" aria-label="${t('Months shown','কত মাস')}" onchange="range=+this.value;render()">${[3,6,12].map(n=>`<option value=${n} ${n===range?'selected':''}>${t(n+' months',n+' মাস')}</option>`).join('')}</select>`)+`<p><span class=legend style="background:var(--in)"></span>${kind(0)} &nbsp; <span class=legend style="background:var(--r)"></span>${kind(1)}</p>`+chart())+'</section>'
}
let spendCats=[]
function spending(a,spent){
 let list=group(a,x=>x.cat,cost).filter(x=>x.amount>0),rest=list.length>6?list.splice(5):[];spendCats=list.map(x=>x.name)
 return box(head(t('Where it went','টাকা কোথায় গেল'),btn(t('Budgets','বাজেট'),'go(4)','pill'))+`<div class=spend>${list.map((x,i)=>{
  let limit=d.budgets.find(b=>b.name===x.name)?.amount,over=limit&&x.amount>limit
  return `<button onclick="openCategory(spendCats[${i}])">${row('<span>'+esc(catName(x.name))+'</span>','<b>'+secret(x.amount)+'</b>')}${bar(x.amount/list[0].amount*100,over?'var(--r)':'var(--g)')}<small class="${over?'neg':''}">${digits(Math.round(x.amount*100/spent))}%${limit?', '+(over?t('over the limit of ','সীমা পেরিয়েছে, সীমা '):t('limit ','সীমা '))+secret(limit):''}</small></button>`}).join('')}${rest.length?row(`<span class=mut>${digits(rest.length)+t(' more categories',' টি আরও খাত')}</span>`,'<b>'+secret(sum(rest))+'</b>'):''}</div>`)
}

function comingUp(){
 let list=due(m).filter(x=>!x.paid).map(x=>({date:x.date,name:x.name,note:t('Bill','বিল'),amount:x.amount,pay:`edit('tx','',1,'${esc(x.id)}')`}))
 if(m===current){
  let edge=new Date(Date.parse(today)+30*86400000).toISOString().slice(0,10)
  list.push(...due(shift(m,1)).filter(x=>!x.paid&&x.date<=edge&&x.date.slice(0,7)>m).map(x=>({date:x.date,name:x.name,note:t('Bill','বিল'),amount:x.amount})))
  for(let {x,out,left} of loans(d.tx))if(left&&x.deadline&&x.deadline<=edge)list.push({date:x.deadline,name:x.who,note:out?t('Pay back','শোধ দিতে হবে'):t('Collect','আদায় করতে হবে'),amount:left/100,open:'go(3)'})
 }
 list.sort((x,y)=>x.date.localeCompare(y.date))
 return box(head(t('Coming up','সামনে যা আছে'),btn(t('Calendar','ক্যালেন্ডার'),'go(7)','pill'))+(list.slice(0,5).map(x=>`<div class="soon ${x.date<today?'late':''}"><time datetime="${esc(x.date)}">${date(x.date,{month:'short'})}<b>${date(x.date,{day:'numeric'})}</b></time><div><b>${esc(x.name)}</b><small>${x.note}, ${whenText(x.date)}</small></div><div class=end><b>${secret(x.amount)}</b>${x.pay?'<br>'+btn(t('Pay','পরিশোধ'),x.pay,'pill'):x.open?'<br>'+btn(t('Open','খোলো'),x.open,'pill'):''}</div></div>`).join('')||`<p class=space>${t('No bills or loan dates in the next 30 days.','আগামী ৩০ দিনে কোনো বিল বা ধারের তারিখ নেই।')}</p>`+btn(ic(12)+t('Add bill','বিল যোগ'),"edit('bills')",'outline space')))
}

function overview(v){
 let {a,all,income,spent,saved}=v,owes=sum(all,owe),back=sum(all,recv)
 let recent=box(head(t('Recent transactions','সাম্প্রতিক লেনদেন'),btn(t('View all','সব দেখো'),'go(1)','pill'))+(a.length?entries(sorted(a).slice(0,6)):`<p class=space>${t('Nothing recorded this month. Add your first income or expense to see where your money goes.','এই মাসে কিছু যোগ হয়নি। প্রথম আয় বা খরচ যোগ করলে টাকার হিসাব দেখা যাবে।')}</p>`+btn(ic(12)+t('Add transaction','লেনদেন যোগ'),'quickEntry()','primary space')))
 return `<div class=lead>${noteCard(v)}${monthCard(v)}</div>`+purse()+hints(a,income,spent)+
 (income||spent?`<div class=grid>${cashFlow()}${spent?spending(a,spent):''}</div>`:'')+
 `<div class=grid>${recent}${comingUp()}</div>`+
 (owes||back?loanStrip(all,a,v.bal):'')+
 (d.goals.length?panel(head(title(5),btn(t('View all','সব দেখো'),'go(5)','pill'))+goals(true)):'')
}
function reportTop(v){
 return `<div class=lead>${noteCard(v)}${monthCard(v)}</div>`+loanStrip(v.all,v.a,v.bal)+`<div class=grid>${cashFlow()}${v.spent?spending(v.a,v.spent):''}</div>`
}

/* Transactions grouped under the day they happened, with what the day cost. */
function byDay(a){
 if(!a.length)return empty()
 let days=new Map();for(let x of a){if(!days.has(x.date))days.set(x.date,[]);days.get(x.date).push(x)}
 return [...days].map(([h,xs])=>{let c=sum(xs,cost),n=dayGap(h);return `<div class=dayHead><span>${n===0||n===-1?whenText(h):date(h,{weekday:'short',day:'numeric',month:'short',...h.slice(0,4)!==current.slice(0,4)?{year:'numeric'}:{}})}</span>${c?`<span>${t('Spent ','খরচ ')+money(c)}</span>`:''}</div>`+entries(xs,false)}).join('')
}

/* Search: pages, actions and every transaction from one box. */
let finds=[]
function finder(){
 pop(t('Search','খোঁজো'),`<input class=finder id=find type=search autocomplete=off aria-label="${t('Search','খোঁজো')}" placeholder="${t('Page, action, person or amount','পেজ, কাজ, ব্যক্তি বা টাকার অঙ্ক')}"><div class=found id=found></div>`)
 let input=$('#find');input.oninput=paintFinds;paintFinds();input.focus()
 modal.onkeydown=e=>{
  if(!$('#find'))return
  let list=[...modal.querySelectorAll('.found button')],i=list.indexOf(document.activeElement)
  if(e.key==='ArrowDown'){e.preventDefault();list[Math.min(i+1,list.length-1)]?.focus()}
  else if(e.key==='ArrowUp'){e.preventDefault();i>0?list[i-1].focus():input.focus()}
  else if(e.key==='Enter'&&document.activeElement===input){e.preventDefault();list[0]?.click()}
 }
}
function paintFinds(){
 let q=$('#find').value.trim().toLowerCase(),has=s=>String(s).toLowerCase().includes(q)
 let acts=[[18,t('Add expense','খরচ যোগ'),()=>edit('tx','',1)],[17,t('Add income','আয় যোগ'),()=>edit('tx','',0)],[1,t('Transfer between wallets','ওয়ালেটে ট্রান্সফার'),()=>edit('tx','',2)],[7,t('Add bill','বিল যোগ'),()=>edit('bills')],[5,t('Add goal','লক্ষ্য যোগ'),()=>edit('goals')],[uiIcons.palette,t('Change appearance','থিম বদলাও'),themeMenu]].filter(x=>has(x[1]))
 let places=pages.map((p,i)=>[i,title(i),()=>go(i),p]).filter(x=>has(x[1])||has(x[3]))
 let rows=q?sorted(d.tx.filter(x=>[x.name,x.who,x.cat,catName(x.cat||''),x.note,x.location,x.amount,wallet(x.w)].some(v=>v!=null&&has(v)))).slice(0,8).map(x=>[1,x.name||kind(x.k),()=>edit('tx',x.id),date(x.date,{day:'numeric',month:'short',year:'numeric'}),money(x.k===2?x.amount:net(x))]):[]
 finds=[]
 let part=(name,list,meta)=>list.length?`<h3>${name}</h3>`+list.map(x=>{finds.push(x[2]);return `<button onclick="useFind(${finds.length-1})">${ic(x[0])}<span>${esc(x[1])}${meta?`<small>${esc(x[3])}</small>`:''}</span>${meta?`<b>${x[4]}</b>`:''}</button>`}).join(''):''
 $('#found').innerHTML=part(t('Transactions','লেনদেন'),rows,true)+part(t('Actions','কাজ'),acts)+part(t('Pages','পেজ'),places)||`<p style="padding:12px 10px">${t('Nothing matches. Try a name, category or amount.','কিছু মেলেনি। নাম, খাত বা টাকার অঙ্ক দিয়ে খোঁজো।')}</p>`
}
function useFind(i){let run=finds[i];modal.close();run()}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&ready&&!portalActive){e.preventDefault();if(!modal.open)finder()}})

/* Appearance */
const skinLabel=i=>bn?['বেগুনি','মিন্ট','সোনালি'][i]:skinNames[i],modeLabel=k=>({auto:t('Match device','ডিভাইসের মতো'),light:t('Light','লাইট'),dark:t('Dark','ডার্ক')})[k]
function themeMenu(){
 let notes=[['#3a2578','#b7a2f0'],['#0b4a3d','#7fcdb4'],['#4d3209','#d9b066']]
 pop(t('Appearance','থিম'),`<div class=themePicks>${notes.map(([a,b],i)=>`<button class=themePick aria-pressed="${currentSkin()===i}" onclick="setSkin(${i})"><i style="background:${a};color:${b}">${rosette(3)}</i>${skinLabel(i)}</button>`).join('')}</div><div class=segment>${modeNames.map(k=>`<button aria-pressed="${currentMode()===k}" onclick="setMode('${k}')">${modeLabel(k)}</button>`).join('')}</div>`)
}
function setSkin(i){localStorage.hfLoginTheme=i;applySkin();render();modal.close();themeMenu()}
function setMode(k){localStorage.hfMode=k;applySkin();render();modal.close();themeMenu()}
function themeButton(){return `<button class=icon aria-label="${t('Appearance','থিম')}" title="${t('Appearance','থিম')}" onclick="themeMenu()">${ic(uiIcons.palette,21)}</button>`}
function monthPicker(){return `<div class=row style="gap:2px"><button class=icon aria-label="${t('Previous month','আগের মাস')}" onclick="changeMonth(shift(m,-1))">${ic(uiIcons.prev,20)}</button>${btn(monthName(m),'pickMonth()','outline')}<button class=icon aria-label="${t('Next month','পরের মাস')}" onclick="changeMonth(shift(m,1))">${ic(uiIcons.next,20)}</button></div>`}
