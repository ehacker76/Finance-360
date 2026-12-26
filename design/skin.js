/* Colour (0 violet, 1 mint, 2 gold) and light/dark mode. Shared by every page; saved in this browser. */
const skinNames=['Violet','Mint','Gold'],modeNames=['auto','light','dark']
function currentSkin(){try{let v=Number(localStorage.hfLoginTheme);return [0,1,2].includes(v)?v:0}catch{return 0}}
function currentMode(){try{return modeNames.includes(localStorage.hfMode)?localStorage.hfMode:'auto'}catch{return 'auto'}}
function applySkin(){
 let mode=currentMode(),root=document.documentElement
 if(mode==='auto')mode=typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
 root.setAttribute?.('data-skin',currentSkin());root.setAttribute?.('data-mode',mode)
 document.body?.setAttribute?.('data-skin',currentSkin())
}
applySkin()
window.addEventListener?.('storage',e=>{if(['hfLoginTheme','hfMode'].includes(e.key))applySkin()})
if(typeof matchMedia==='function')matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applySkin)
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
