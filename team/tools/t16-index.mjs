import {read} from './t16-course.mjs'
const data=read('confirm'),sites={...read('newsites'),drop:data.drop},matrix=[...read('newmatrix'),...data.tests]
const expected={
low:['Low parapet','hop','Pass selection, snap'],parapet:['Concrete parapet','vault','Pass'],beam:['W-beam','vault','Pass selection, stalls'],cut:['Stone cut','climb','Pass selection, snap'],terrace:['Terrace','climb','Fail'],rail:['Mall rail','vault','Fail'],jeep:['Parked jeep','jump','Pass'],tent:['Tent','jump','Pass'],sign:['Signpost','jump','Pass'],pole:['Utility pole','jump','Pass'],house:['House','jump','Blocked, see note'],bench:['Bench','vault','Pass near threshold'],counter:['Stall counter','climb','Pass selection'],cairn:['Cairn','vault','Pass from near'],lamp:['Mall lamp','jump + stop','Fail collision'],pine:['Large pine','jump','Pass'],thin:['Thin oak','jump','Pass'],rock:['Boulder','jump','Pass stop'],stone:['Milestone','vault','Pass selection'],drop:['Steep parapet','jump only','Fail']}
console.log('|Obstacle|Centre x, z|Height m|Facing rad|Expected|Late / early run|All 24 trials|Result|\n|---|---|---:|---:|---|---|---|---|')
for(let [n,[name,expect,result]] of Object.entries(expected)){
let s=sites[n],a=matrix.filter(q=>q.n===n),b=a[4],c=a[5],cnt={}
for(let q of a)cnt[q.kind]=(cnt[q.kind]||0)+1
let h=s.top!=null?s.top-b.a[1]:s.H
console.log('|'+[name,s.x.toFixed(3)+', '+s.z.toFixed(3),h?.toFixed(2)??'unknown',s.yaw.toFixed(5),expect,b.kind+' / '+c.kind,Object.entries(cnt).map(([k,v])=>v+' '+k).join(', '),result].join('|')+'|')}
console.log('\n### Head-on run from 0.36 m\n\nAll starts request 5 m/s. Elapsed includes approach and exit through the first grounded tick outside the fitted move. Air counts only ungrounded ticks. A fitted hop or vault holds ground=true throughout, so zero is a flag reading. Peak is player origin above the starting floor. Exit and +0.2 s are m/s.\n\n|Obstacle|Start x, z|Elapsed s|Air ticks|Peak m|Exit|+0.2 s|\n|---|---|---:|---:|---:|---:|---:|')
for(let [n,[name]] of Object.entries(expected)){let b=matrix.filter(q=>q.n===n)[4];console.log('|'+[name,b.a[0].toFixed(4)+', '+b.a[2].toFixed(4),(b.i/60).toFixed(2),b.air,b.peak.toFixed(2),b.b[3].toFixed(2),b.c[3].toFixed(2)].join('|')+'|')}
