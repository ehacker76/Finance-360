/** Inlines the shared design files into a page. Used by each service's embed script and page tests. */
import fs from 'node:fs'
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8')
const early="try{let e=document.documentElement,m=localStorage.hfMode||'auto';e.dataset.skin=[1,2].includes(+localStorage.hfLoginTheme)?+localStorage.hfLoginTheme:0;e.dataset.mode=m==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):m}catch{}"
export function dress(html){
 const parts={'/*TOKENS*/':'tokens.css','/*THEME*/':'theme.css','/*SKIN*/':'skin.js','/*UI*/':'ui.js'}
 for(const [mark,file] of Object.entries(parts))html=html.replace(mark,()=>read(file))
 return html.replace('</style>',()=>'</style><script>'+early+'</script>')
}
/** Fonts travel inside the worker bundle, so no page depends on an outside font host. */
export const fonts=()=>JSON.stringify(Object.fromEntries(['anek-latin','anek-bangla'].map(n=>['/fonts/'+n+'.woff2',fs.readFileSync(new URL('fonts/'+n+'.woff2',import.meta.url)).toString('base64')])))
