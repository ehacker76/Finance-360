import fs from 'node:fs'
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker/index.js','utf8').replace('/*HTML*/""',()=>JSON.stringify(fs.readFileSync('index.html','utf8'))).replace('/*APP*/""',()=>JSON.stringify(fs.readFileSync('app.html','utf8'))))
