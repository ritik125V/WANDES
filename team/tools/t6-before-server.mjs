import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import path from 'node:path'
const files=new Map(),hash=createHash('sha256')
for(const f of ['index.html',...fs.readdirSync('src',{recursive:true}).sort().filter(f=>f.endsWith('.js')).map(f=>'src/'+f)]){
let s=execFileSync('git',['show','af456c3:'+f],{encoding:'utf8'});files.set(path.resolve(f),s);hash.update(s)}
console.log('Source',hash.digest('hex'))
const server=await createServer({server:{host:'127.0.0.1',port:5190,strictPort:true,hmr:false,watch:null},plugins:[{name:'tester-snapshot',enforce:'pre',load(id){return files.get(id.split('?')[0])},transformIndexHtml:{order:'pre',handler(){return files.get(path.resolve('index.html'))}}}]})
await server.listen();server.printUrls()
