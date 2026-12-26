/* Theme (0 Purple Glass, 1 Mint Growth, 2 Gold Vault) and its mode. Shared by every page; saved in this browser. */
const skinNames=['Purple Glass','Mint Growth','Gold Vault'],modeNames=['theme','light','dark']
function currentSkin(){try{let v=Number(localStorage.hfLoginTheme);return [0,1,2].includes(v)?v:0}catch{return 0}}
function currentMode(){try{return ['light','dark'].includes(localStorage.hfMode)?localStorage.hfMode:'theme'}catch{return 'theme'}}
function applySkin(){
 let mode=currentMode(),root=document.documentElement
 if(mode==='theme')mode=currentSkin()===1?'light':'dark'
 root.setAttribute?.('data-skin',currentSkin());root.setAttribute?.('data-mode',mode)
 document.body?.setAttribute?.('data-skin',currentSkin())
}
applySkin()
window.addEventListener?.('storage',e=>{if(['hfLoginTheme','hfMode'].includes(e.key))applySkin()})
const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
/* The card leans towards the pointer. */
if(!calm)window.addEventListener?.('pointermove',e=>{
 let el=e.pointerType==='mouse'&&document.querySelector('.tilt');if(!el)return
 el.style.setProperty('--tiltX',(.5-e.clientY/innerHeight)*16+'deg');el.style.setProperty('--tiltY',(e.clientX/innerWidth-.5)*24+'deg')
})
const coin=()=>'<div class=coin><b>৳</b></div>'
function bankScene(coins=2){
 let waves=Array.from({length:80},(_,i)=>'<path d="M'+(90+i*3)+' 280C480 135 '+(135+i*3)+' 50 440 '+(i*2-80)+'"/>').join('')
 return '<div class=scene aria-hidden=true><div class=tilt><div class="bank back"></div><div class=bank><svg viewBox="0 0 400 252" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-opacity=".5">'+waves+'</svg><strong>Finance 360</strong><span class=chip></span><span class=number>•••• •••• 0360</span><span class=rings></span><span class=glare></span></div>'+coin().repeat(coins)+'</div></div>'
}
/* Fine engraved rosette, the kind printed on banknotes: bands of interlaced waves around a centre. */
function rosette(density=8){
 let out='',bands=[[62,20,12],[112,26,18],[166,24,24],[212,16,36]]
 for(const [base,wave,lobes] of bands)for(let k=0;k<density;k++){
  let d='',turn=k/density*2*Math.PI,steps=lobes*12
  for(let i=0;i<=steps;i++){
   let a=i/steps*2*Math.PI,q=base+wave*Math.sin(lobes*a+turn)*(1-.35*Math.cos(lobes/3*a))
   d+=(i?'L':'M')+(q*Math.cos(a)).toFixed(1)+' '+(q*Math.sin(a)).toFixed(1)
  }
  out+='<path d="'+d+'Z"/>'
 }
 return '<svg class="rosette" aria-hidden="true" viewBox="-240 -240 480 480" fill="none" stroke="currentColor" stroke-width=".7">'+out+'</svg>'
}
