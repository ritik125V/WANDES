import {spawn} from 'node:child_process'
import fs from 'node:fs'
import './r2-server.mjs'
for(let q of ['high','low','edges']){
let name=q==='edges'?'T8':'T7-'+q
let url='http://127.0.0.1:5189/?test&q='+(q==='edges'?'high':q+'&autoRes=false&fixedres&res=1')
let f=fs.openSync('team/reports/'+name+'.log','w')
console.log(name,new Date())
let c=spawn(process.execPath,['team/tools/r2-browser.mjs','team/tools/'+(q==='edges'?'t8':'t7')+'.mjs','--gpu','--url',url],{stdio:['ignore',f,f]})
fs.closeSync(f)
let code=await new Promise(r=>c.on('exit',r))
if(code!==0)process.exit(1)
}
process.exit(0)
