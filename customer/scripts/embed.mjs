import {dress,fonts} from '../../design/dress.mjs'
import fs from 'node:fs'
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker/index.js','utf8').replace('/*FONTS*/{}',fonts).replace('/*HTML*/""',()=>JSON.stringify(dress(fs.readFileSync('index.html','utf8')))).replace('/*APP*/""',()=>JSON.stringify(dress(fs.readFileSync('app.html','utf8')))))
