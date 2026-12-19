import repeat from "./t1-repeat.mjs"
import extra from "./t4-extra.mjs"
import geometry from './t2.mjs'
import realism from './t3.mjs'
import movement from './t4.mjs'
export default async ctx=>{for(let test of [repeat,geometry,realism,movement,extra])try{await test(ctx)}catch(e){console.error(test.name,e.stack)}}
